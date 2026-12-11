import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { apiGet, getMe } from '@/lib/api';
import { Onboarding } from '@/components/Onboarding';
import type { ProviderLite } from '@/lib/types';

export const metadata: Metadata = { title: 'My services · StreamSphere' };

export default async function Page() {
  const me = await getMe();
  if (!me) redirect('/login?next=/onboarding');
  const [providers, genres] = await Promise.all([apiGet<ProviderLite[]>('/providers'), apiGet<{ id: number; name: string }[]>('/genres')]);
  return (
    <Onboarding
      providers={providers ?? []}
      genres={genres ?? []}
      initial={{
        providerIds: me.subscriptions.map((p) => p.id),
        languages: me.preference?.languages ?? [],
        genreIds: me.preference?.genreIds ?? [],
      }}
    />
  );
}
