import 'server-only';
import { cookies } from 'next/headers';
import type { Me } from './types';

export const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

/** Server-side GET that forwards the user's token (if any). Returns null on 401/404. */
export async function apiGet<T>(path: string): Promise<T | null> {
  const token = (await cookies()).get('ss_token')?.value;
  try {
    const res = await fetch(`${API}${path}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      cache: 'no-store',
    });
    if (res.status === 401 || res.status === 404) return null;
    if (!res.ok) throw new Error(`API ${res.status}`);
    return res.json();
  } catch (e) {
    console.error('apiGet failed', path, e);
    return null;
  }
}

/** Like apiGet, but tells "not signed in" apart from "API unavailable". */
export async function apiGetStatus<T>(path: string): Promise<{ data: T | null; status: number }> {
  const token = (await cookies()).get('ss_token')?.value;
  try {
    const res = await fetch(`${API}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {}, cache: 'no-store' });
    return { data: res.ok ? await res.json() : null, status: res.status };
  } catch (e) {
    console.error('apiGetStatus failed', path, e);
    return { data: null, status: 0 };
  }
}

export const getMe = () => apiGet<Me>('/me');
