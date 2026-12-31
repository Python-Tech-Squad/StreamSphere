import type { Metadata } from 'next';
import { apiGet, getMe } from '@/lib/api';
import { TonightDeck } from '@/components/TonightDeck';
import { providerLogoUrl } from '@/lib/providerLogos';
import type { ProviderLite } from '@/lib/types';

export const metadata: Metadata = {
  title: 'What to watch tonight · StreamSphere',
  description:
    'Pick a mood, how much time you have and your streaming apps, then swipe through movies and series to watch tonight in India.',
};

/** The apps most people in India have, in this order; a few names differ between our data sources. */
const COMMON = [
  /^netflix/i,
  /prime video/i,
  /hotstar/i,
  /sony ?liv/i,
  /zee5/i,
  /^apple tv/i,
  /crunchyroll/i,
  /^aha/i,
  /sun ?nxt/i,
  /mx player/i,
];

export default async function Tonight() {
  const [providers, me] = await Promise.all([apiGet<ProviderLite[]>('/providers'), getMe()]);
  const withLogo = (providers ?? []).filter((p) => providerLogoUrl(p));
  const known = COMMON.map((name) => withLogo.find((p) => name.test(p.name))).filter((p) => !!p);
  return (
    <div className="shell overflow-x-clip pt-24 pb-16">
      <h1 className="text-3xl font-extrabold tracking-[-0.03em] sm:text-5xl">What to watch tonight</h1>
      <p className="mt-2 max-w-xl text-base sm:text-lg font-medium text-muted">Swipe right to save a title, left to skip it.</p>
      <TonightDeck providers={known} hasServices={!!me?.subscriptions.length} />
    </div>
  );
}
