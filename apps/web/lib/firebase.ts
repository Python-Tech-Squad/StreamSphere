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

export const hasAnalytics = isFirebaseConfigured && Boolean(firebaseConfig.measurementId);

let analytics: Promise<Analytics | null> | null = null;

/** Starts Google Analytics for Firebase after the visitor agrees; turns it off and removes its cookies when they do not. */
export async function setAnalytics(on: boolean) {
  try {
    if (on) {
      analytics ??= (async () => {
        const app = getFirebaseApp();
        const { getAnalytics, isSupported } = await import('firebase/analytics');
        return app && (await isSupported()) ? getAnalytics(app) : null;
      })();
    }
    const running = await analytics;
    if (running) (await import('firebase/analytics')).setAnalyticsCollectionEnabled(running, on);
  } catch (e) {
    console.warn('Firebase Analytics not started:', e);
  }
  if (on) return;
  // Google sets its cookies on the widest domain the browser allows, so try each parent domain.
  const parts = location.hostname.split('.');
  const domains = ['', ...parts.map((_, n) => `; domain=${parts.slice(n).join('.')}`)];
  for (const name of document.cookie.split('; ').map((c) => c.split('=')[0]))
    if (name.startsWith('_ga')) for (const d of domains) document.cookie = `${name}=; path=/; max-age=0${d}`;
}

/** Opens the Google sign-in popup via Firebase Auth and returns a Firebase ID token for the API to verify. */
export async function googleIdToken(): Promise<string> {
  const app = getFirebaseApp();
  if (!app) throw new Error('Google sign-in is not configured');
  const { getAuth, GoogleAuthProvider, signInWithPopup, signOut } = await import('firebase/auth');
  const auth = getAuth(app);
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  const token = await cred.user.getIdToken();
  // StreamSphere keeps its own session; the Firebase session is only needed to obtain this token.
  await signOut(auth).catch(() => undefined);
  return token;
}
