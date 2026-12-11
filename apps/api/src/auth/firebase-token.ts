import { createPublicKey, verify, type JsonWebKey } from 'node:crypto';

/** Google's public keys for Firebase Auth ID tokens. */
const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

export interface FirebaseClaims {
  sub: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
  firebase?: { sign_in_provider?: string };
}

let cache: { keys: Map<string, JsonWebKey>; expires: number } | null = null;

async function keys(fetchFn: typeof fetch = fetch) {
  if (cache && cache.expires > Date.now()) return cache.keys;
  const res = await fetchFn(JWKS_URL);
  if (!res.ok) throw new Error(`Could not load Google signing keys (${res.status})`);
  const body = (await res.json()) as { keys: (JsonWebKey & { kid: string })[] };
  const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get('cache-control') ?? '')?.[1] ?? 3600);
  cache = { keys: new Map(body.keys.map((k) => [k.kid, k])), expires: Date.now() + maxAge * 1000 };
  return cache.keys;
}

const b64json = (part: string) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));

/**
 * Verifies a Firebase Auth ID token as Firebase documents it: RS256 signed by a current Google key,
 * aud = project id, iss = https://securetoken.google.com/<project id>, not expired, issued in the past, non-empty sub.
 * Throws on any failure.
 */
export async function verifyFirebaseIdToken(token: string, projectId: string, now = Date.now() / 1000, fetchFn?: typeof fetch) {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Malformed token');
  const header = b64json(parts[0]);
  const claims = b64json(parts[1]) as FirebaseClaims & { aud: string; iss: string; exp: number; iat: number; auth_time?: number };
  if (header.alg !== 'RS256' || !header.kid) throw new Error('Unexpected token algorithm');
  const jwk = (await keys(fetchFn)).get(header.kid);
  if (!jwk) throw new Error('Unknown signing key');
  const ok = verify(
    'RSA-SHA256',
    Buffer.from(`${parts[0]}.${parts[1]}`),
    createPublicKey({ key: jwk, format: 'jwk' }),
    Buffer.from(parts[2], 'base64url'),
  );
  if (!ok) throw new Error('Bad signature');
  const skew = 60;
  if (claims.aud !== projectId) throw new Error('Token is for another project');
  if (claims.iss !== `https://securetoken.google.com/${projectId}`) throw new Error('Bad issuer');
  if (!(claims.exp > now - skew)) throw new Error('Token expired');
  if (!(claims.iat < now + skew) || (claims.auth_time !== undefined && !(claims.auth_time < now + skew)))
    throw new Error('Token issued in the future');
  if (!claims.sub) throw new Error('Missing subject');
  return claims;
}

/** Test hook. */
export const resetFirebaseKeyCache = () => (cache = null);
