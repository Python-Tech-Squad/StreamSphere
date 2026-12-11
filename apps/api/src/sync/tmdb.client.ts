// api.tmdb.org is TMDB's official alternate domain; api.themoviedb.org is blocked by some Indian ISPs.
const BASE = process.env.TMDB_BASE_URL ?? 'https://api.tmdb.org/3';
export const IMG = 'https://image.tmdb.org/t/p/';

/** Minimal TMDB v3 client. Accepts either a v3 API key or a v4 read-access token. */
export class TmdbClient {
  constructor(private key: string) {
    if (!key) throw new Error('TMDB_API_KEY is not set');
  }

  async get<T = any>(path: string, params: Record<string, string | number> = {}, attempt = 0): Promise<T> {
    const isBearer = this.key.length > 40;
    const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]));
    if (!isBearer) qs.set('api_key', this.key);
    const res = await fetch(`${BASE}${path}?${qs}`, {
      headers: isBearer ? { Authorization: `Bearer ${this.key}`, accept: 'application/json' } : { accept: 'application/json' },
    });
    if ((res.status === 429 || res.status >= 500) && attempt < 4) {
      await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
      return this.get(path, params, attempt + 1);
    }
    if (!res.ok) throw new Error(`TMDB ${res.status} ${path}`);
    return res.json() as Promise<T>;
  }
}

/** Run tasks with limited concurrency. */
export async function pool<T>(items: T[], size: number, fn: (item: T) => Promise<void>) {
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (i < items.length) await fn(items[i++]);
    }),
  );
}
