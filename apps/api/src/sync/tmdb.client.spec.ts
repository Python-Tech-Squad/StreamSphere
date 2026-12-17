import { TmdbClient, pool } from './tmdb.client';

describe('TmdbClient', () => {
  afterEach(() => jest.restoreAllMocks());

  it('requires a key', () => {
    expect(() => new TmdbClient('')).toThrow('TMDB_API_KEY');
  });

  it('sends a v3 key as query param', async () => {
    const f = jest.spyOn(global, 'fetch').mockResolvedValue(new Response('{"ok":1}', { status: 200 }));
    await new TmdbClient('abc').get('/genre/movie/list', { language: 'en' });
    expect(String(f.mock.calls[0][0])).toContain('api_key=abc');
  });

  it('sends a v4 token as bearer header', async () => {
    const f = jest.spyOn(global, 'fetch').mockResolvedValue(new Response('{}', { status: 200 }));
    await new TmdbClient('x'.repeat(50)).get('/x');
    expect((f.mock.calls[0][1] as any).headers.Authorization).toMatch(/^Bearer /);
  });

  it('retries on 429 then succeeds', async () => {
    jest.spyOn(global, 'setTimeout').mockImplementation(((fn: () => void) => {
      fn();
      return 0 as any;
    }) as any);
    const f = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(new Response('', { status: 429 }))
      .mockResolvedValueOnce(new Response('{"v":2}', { status: 200 }));
    await expect(new TmdbClient('abc').get('/x')).resolves.toEqual({ v: 2 });
    expect(f).toHaveBeenCalledTimes(2);
  });

  it('throws on 404 without retry', async () => {
    const f = jest.spyOn(global, 'fetch').mockResolvedValue(new Response('', { status: 404 }));
    await expect(new TmdbClient('abc').get('/x')).rejects.toThrow('TMDB 404');
    expect(f).toHaveBeenCalledTimes(1);
  });
});

describe('pool', () => {
  it('processes every item with limited concurrency', async () => {
    let active = 0,
      peak = 0;
    const seen: number[] = [];
    await pool([1, 2, 3, 4, 5, 6, 7], 3, async (n) => {
      peak = Math.max(peak, ++active);
      await new Promise((r) => setImmediate(r));
      seen.push(n);
      active--;
    });
    expect(seen.sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(peak).toBeLessThanOrEqual(3);
  });
});
