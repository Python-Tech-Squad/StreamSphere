import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import type { Me } from './types';

export const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

const WAIT = 10_000; // ms; a stalled answer must not keep the page loading forever
const ALWAYS_SHARED = /^\/(providers|genres)$/;
const SHARED = /^\/(feed\/home|titles\/\d+|search\?(?!.*\bq=))/;

/** One request per path and visitor while a page renders, however many components ask for it. */
const get = cache(async (path: string, token: string | undefined): Promise<{ data: unknown; status: number }> => {
  // What signed-out visitors see is the same for everyone, so it is kept for 5 minutes and answers at once, even while
  // the API sleeps. Text searches are not kept: they also look for new titles.
  const shared = ALWAYS_SHARED.test(path) || (!token && SHARED.test(path));
  const ask = () =>
    fetch(`${API}${path}`, {
      headers: token && !shared ? { Authorization: `Bearer ${token}` } : {},
      signal: AbortSignal.timeout(WAIT),
      ...(shared ? { next: { revalidate: 300 } } : { cache: 'no-store' }),
    });
  try {
    const res = await ask().catch((e) => {
      if (e?.name === 'TimeoutError') throw e;
      return ask(); // the API may have just closed the idle connection we reused
    });
    if (isDown(res.status)) console.error('API error', path, res.status);
    return { data: res.ok ? await res.json() : null, status: res.status };
  } catch (e) {
    console.error('API unreachable', path, e);
    return { data: null, status: 0 };
  }
});

/** Server-side GET that forwards the user's token (if any). Status 0 means the API could not be reached. */
export async function apiGetStatus<T>(path: string): Promise<{ data: T | null; status: number }> {
  const token = (await cookies()).get('ss_token')?.value;
  return get(path, token) as Promise<{ data: T | null; status: number }>;
}

/** The API is asleep, restarting or overloaded, so the same request can work in a moment. */
export const isDown = (status: number) => status === 0 || status === 429 || status >= 500;

/** Like apiGetStatus, for callers that only need the data. */
export const apiGet = async <T>(path: string): Promise<T | null> => (await apiGetStatus<T>(path)).data;

/** Null for signed-out visitors, without asking the API. */
export const getMe = async () => ((await cookies()).has('ss_token') ? apiGet<Me>('/me') : null);

/** For pages that need an account: sends signed-out visitors to the login page. Null means the API is down, not signed out. */
export async function requireMe(next: string): Promise<Me | null> {
  const { data, status } = await apiGetStatus<Me>('/me');
  if (!data && !isDown(status)) redirect(`/login?next=${next}`);
  return data;
}
