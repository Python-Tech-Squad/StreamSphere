import { PosterGridSkeleton, Shimmer } from '@/components/Skeleton';

export default function Loading() {
  return (
    <div className="shell pt-28" role="status" aria-label="Searching">
      <Shimmer className="h-10 w-72" />
      <div className="mt-6 flex gap-2">
        {Array.from({ length: 5 }, (_, i) => (
          <Shimmer key={i} className="h-9 w-24 !rounded-full" />
        ))}
      </div>
      <div className="mt-8">
        <PosterGridSkeleton count={18} />
      </div>
    </div>
  );
}
