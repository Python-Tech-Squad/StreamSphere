import { PosterGridSkeleton, Shimmer } from '@/components/Skeleton';

export default function Loading() {
  return (
    <div role="status" aria-label="Loading">
      <Shimmer className="h-[70vh] w-full !rounded-none" />
      <div className="shell mt-10 space-y-4">
        <Shimmer className="h-7 w-56" />
        <PosterGridSkeleton count={6} />
      </div>
    </div>
  );
}
