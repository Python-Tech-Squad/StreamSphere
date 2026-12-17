'use client';
import { useEffect } from 'react';
import { initAnalytics } from '@/lib/firebase';

/** Mounts once in the root layout and starts Firebase Analytics after hydration. Renders nothing. */
export function FirebaseAnalytics() {
  useEffect(() => {
    initAnalytics().catch((e) => console.warn('Firebase Analytics not started:', e));
  }, []);
  return null;
}
