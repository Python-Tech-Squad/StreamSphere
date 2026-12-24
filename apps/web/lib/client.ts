'use client';
export const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

export function getToken() {
  return document.cookie
    .split('; ')
    .find((c) => c.startsWith('ss_token='))
    ?.split('=')[1];
}
export function setToken(token: string | null) {
  // Secure: on the live (https) site the browser never sends the token over plain http.
  const secure = location.protocol === 'https:' ? '; secure' : '';
  document.cookie = token
    ? `ss_token=${token}; path=/; max-age=${60 * 60 * 24 * 7}; samesite=lax${secure}`
    : `ss_token=; path=/; max-age=0; samesite=lax${secure}`;
}

/** Client-side fetch with auth. Throws Error(message) on failure. */
export async function apiFetch<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }), ...init.headers },
  });
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(Array.isArray(body.message) ? body.message[0] : (body.message ?? 'Request failed'));
  return body;
}
