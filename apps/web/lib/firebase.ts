'use client';
import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import type { Analytics } from 'firebase/analytics';

/** Firebase web config. These values are public identifiers (not secrets); restrict the API key to your domains in Google Cloud. */
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId);

/** Returns the Firebase app, initialising it once. Null when the env vars are not set. */
export function getFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured) return null;
  return getApps().length ? getApp() : initializeApp(firebaseConfig);
}

let analytics: Promise<Analytics | null> | null = null;

/** Starts Google Analytics for Firebase in the browser only, if supported and a measurement ID is set. */
export function initAnalytics(): Promise<Analytics | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  analytics ??= (async () => {
    const app = getFirebaseApp();
    if (!app || !firebaseConfig.measurementId) return null;
    const { getAnalytics, isSupported } = await import('firebase/analytics');
    return (await isSupported()) ? getAnalytics(app) : null;
  })();
  return analytics;
}
