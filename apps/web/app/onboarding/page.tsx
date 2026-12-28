import type { Metadata } from 'next';
import { apiGet, requireMe } from '@/lib/api';
import { Onboarding } from '@/components/Onboarding';
import { ServerWaking } from '@/components/ServerWaking';
import type { ProviderLite } from '@/lib/types';

export const metadata: Metadata = { title: 'My services · StreamSphere' };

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
        genreIds: me.preference?.genreIds ?? [],
      }}
    />
  );
}
