import type { Metadata } from 'next';
import { apiGet, requireMe } from '@/lib/api';
import { Onboarding } from '@/components/Onboarding';
import { ServerWaking } from '@/components/ServerWaking';
import type { ProviderLite } from '@/lib/types';

export const metadata: Metadata = { title: 'My services · StreamSphere' };

/** Series genres that are now offered as their single genres, for choices saved before that. */
const JOINED: Record<number, number[]> = { 10759: [28, 12], 10765: [878, 14], 10768: [10752] };

export default async function Page() {
  const me = await requireMe('/onboarding');
  if (!me) return <ServerWaking />;
  const [providers, genres] = await Promise.all([apiGet<ProviderLite[]>('/providers'), apiGet<{ id: number; name: string }[]>('/genres')]);
  if (!providers || !genres) return <ServerWaking />;
  return (
    <Onboarding
      providers={providers}
      genres={genres}
      initial={{
        providerIds: me.subscriptions.map((p) => p.id),
        languages: me.preference?.languages ?? [],
        genreIds: [
          ...new Set((me.preference?.genreIds ?? []).flatMap((id) => (genres.some((g) => g.id === id) ? id : (JOINED[id] ?? id)))),
        ],
      }}
    />
  );
}
