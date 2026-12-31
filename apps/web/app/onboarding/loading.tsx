import { Shimmer } from '@/components/Skeleton';

export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="shell max-w-4xl pt-28 pb-40">
      <Shimmer className="h-14 w-72" />
      <Shimmer className="mt-10 h-11 w-full max-w-sm" />
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 12 }, (_, i) => (
          <Shimmer key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
