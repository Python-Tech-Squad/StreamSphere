import type { Metadata } from 'next';
import { apiGetStatus, getMe } from '@/lib/api';
import { ParticleTitle } from '@/components/ParticleTitle';
import { ServerWaking } from '@/components/ServerWaking';
import { RatingBars, ReviewForm, ReviewList, type Reviews } from '@/components/Reviews';

export const metadata: Metadata = { title: 'Reviews · StreamSphere', description: 'What people who use StreamSphere say about it.' };

export default async function ReviewsPage() {
  const [{ data }, me] = await Promise.all([apiGetStatus<Reviews>('/reviews'), getMe()]);
  if (!data) return <ServerWaking />;
  const people = `${data.users.toLocaleString('en-IN')} ${data.users === 1 ? 'person has' : 'people have'} made an account so far.`;
  return (
    <div className="pt-12 sm:pt-16">
      <div className="grid items-start gap-x-16 gap-y-12 lg:grid-cols-[1fr_30rem]">
        <header>
          <ParticleTitle lines={['How did', 'we do?']} />
          <p className="rise-in mt-7 max-w-lg text-lg leading-relaxed text-[#c9c9d1] sm:text-xl">
            {people} Each account can leave one review, good or bad.
          </p>
          {data.average !== null && (
            <div className="rise-in">
              <RatingBars average={data.average} count={data.count} ratings={data.ratings} />
            </div>
          )}
        </header>
        <div className="rise-in">
          <ReviewForm key={data.mine?.id ?? 'new'} mine={data.mine} signedIn={!!me} />
        </div>
      </div>
      <div className="rise-in">
        <ReviewList reviews={data.reviews} mineId={data.mine?.id} isAdmin={me?.role === 'ADMIN'} />
      </div>
    </div>
  );
}
