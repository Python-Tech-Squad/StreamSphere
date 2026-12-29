import type { Metadata } from 'next';
import { apiGetStatus, getMe } from '@/lib/api';
import { ServerWaking } from '@/components/ServerWaking';
import { RatingBars, ReviewForm, ReviewList, type Reviews } from '@/components/Reviews';

export const metadata: Metadata = { title: 'Reviews · StreamSphere', description: 'What people who use StreamSphere say about it.' };

export default async function ReviewsPage() {
  const [{ data }, me] = await Promise.all([apiGetStatus<Reviews>('/reviews'), getMe()]);
  if (!data) return <ServerWaking />;
  const people = `${data.users.toLocaleString('en-IN')} ${data.users === 1 ? 'person has' : 'people have'} made an account so far.`;
  return (
    <div className="shell pt-32">
      <div className="grid items-start gap-x-16 gap-y-12 lg:grid-cols-[1fr_30rem]">
        <header>
          <h1 className="max-w-xl text-5xl leading-[1.02] font-extrabold tracking-[-0.045em] text-balance sm:text-7xl">How did we do?</h1>
          <p className="mt-5 max-w-lg text-lg leading-relaxed font-medium text-muted sm:text-xl">
            {people} Each account can leave one review, good or bad.
          </p>
          {data.average !== null && <RatingBars average={data.average} count={data.count} ratings={data.ratings} />}
        </header>
        <ReviewForm key={data.mine?.id ?? 'new'} mine={data.mine} signedIn={!!me} />
      </div>
      <ReviewList reviews={data.reviews} mineId={data.mine?.id} isAdmin={me?.role === 'ADMIN'} />
    </div>
  );
}
