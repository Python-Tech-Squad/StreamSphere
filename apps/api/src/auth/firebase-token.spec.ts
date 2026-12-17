import { generateKeyPairSync, sign } from 'node:crypto';
import { resetFirebaseKeyCache, verifyFirebaseIdToken } from './firebase-token';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const other = generateKeyPairSync('rsa', { modulusLength: 2048 });
const P = 'demo-project';
const NOW = 1_800_000_000;
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256', use: 'sig' };
const fetchFn = (async () =>
  new Response(JSON.stringify({ keys: [jwk] }), { headers: { 'cache-control': 'max-age=60' } })) as unknown as typeof fetch;

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
function token(claims: object = {}, header: object = {}, key = privateKey) {
  const h = b64({ alg: 'RS256', kid: 'k1', ...header });
  const p = b64({
    aud: P,
    iss: `https://securetoken.google.com/${P}`,
    sub: 'uid-1',
    iat: NOW - 10,
    auth_time: NOW - 10,
    exp: NOW + 3600,
    email: 'a@b.com',
    email_verified: true,
    firebase: { sign_in_provider: 'google.com' },
    ...claims,
  });
  return `${h}.${p}.${sign('RSA-SHA256', Buffer.from(`${h}.${p}`), key).toString('base64url')}`;
}
const check = (t: string) => verifyFirebaseIdToken(t, P, NOW, fetchFn);

describe('verifyFirebaseIdToken', () => {
  beforeEach(() => resetFirebaseKeyCache());

  it('accepts a valid token', async () => {
    await expect(check(token())).resolves.toMatchObject({ sub: 'uid-1', email: 'a@b.com' });
  });

  it.each([
    ['wrong audience', token({ aud: 'other' })],
    ['wrong issuer', token({ iss: 'https://evil.example' })],
    ['expired', token({ exp: NOW - 3600 })],
    ['issued in the future', token({ iat: NOW + 3600 })],
    ['empty subject', token({ sub: '' })],
    ['unknown key id', token({}, { kid: 'nope' })],
    ['alg none', token({}, { alg: 'none' })],
    ['signed by another key', token({}, {}, other.privateKey)],
    ['malformed', 'abc.def'],
  ])('rejects %s', async (_, t) => {
    await expect(check(t)).rejects.toThrow();
  });

  it('rejects a token whose payload was changed after signing', async () => {
    const [h, , s] = token().split('.');
    await expect(
      check(`${h}.${b64({ aud: P, iss: `https://securetoken.google.com/${P}`, sub: 'admin', iat: NOW, exp: NOW + 60 })}.${s}`),
    ).rejects.toThrow('Bad signature');
  });
});
