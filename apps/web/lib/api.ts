import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { Me } from './types';

export const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

/**
 * Server-side GET that forwards the user's token (if any). Status 0 means the API could not be reached.
 * A failed connection is tried once more: the API may have just closed the idle connection we reused.
 */
export async function apiGetStatus<T>(path: string): Promise<{ data: T | null; status: number }> {
  const token = (await cookies()).get('ss_token')?.value;
  const init: RequestInit = { headers: token ? { Authorization: `Bearer ${token}` } : {}, cache: 'no-store' };
  try {
    // The signal keeps React from answering the second fetch with the first one's remembered failure.
    const again = () => fetch(`${API}${path}`, { ...init, signal: new AbortController().signal });
    const res = await fetch(`${API}${path}`, init).catch(again);
    if (isDown(res.status)) console.error('API error', path, res.status);
    return { data: res.ok ? await res.json() : null, status: res.status };
  } catch (e) {
    console.error('API unreachable', path, e);
    return { data: null, status: 0 };
  }
}

/** The API is asleep, restarting or overloaded, so the same request can work in a moment. */
export const isDown = (status: number) => status === 0 || status === 429 || status >= 500;

/** Like apiGetStatus, for callers that only need the data. */
export const apiGet = async <T>(path: string): Promise<T | null> => (await apiGetStatus<T>(path)).data;

export const getMe = () => apiGet<Me>('/me');

/** For pages that need an account: sends signed-out visitors to the login page. Null means the API is down, not signed out. */
export async function requireMe(next: string): Promise<Me | null> {
  const { data, status } = await apiGetStatus<Me>('/me');
  if (!data && !isDown(status)) redirect(`/login?next=${next}`);
  return data;
}
