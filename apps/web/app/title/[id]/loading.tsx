import { Shimmer } from '@/components/Skeleton';

export default function Loading() {
  return (
    <div className="shell pt-28" role="status" aria-label="Loading title">
      <div className="flex flex-col gap-8 md:flex-row">
        <Shimmer className="aspect-[2/3] w-56 shrink-0 rounded-[1.5rem]" />
        <div className="flex-1 space-y-4">
          <Shimmer className="h-12 w-2/3" />
          <Shimmer className="h-5 w-1/3" />
          <Shimmer className="h-24 w-full" />
          <div className="flex gap-3">
            <Shimmer className="h-12 w-40 !rounded-full" />
            <Shimmer className="h-12 w-36 !rounded-full" />
          </div>
        </div>
      </div>
    </div>
  );
}
