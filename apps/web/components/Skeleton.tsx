/** Shimmering placeholders that reserve the same space as real content (no layout shift). */
export function Shimmer({ className = '' }: { className?: string }) {
  return <div className={`shimmer rounded-xl bg-surface-2 ${className}`} aria-hidden />;
}

export function PosterGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
      {Array.from({ length: count }, (_, i) => (
        <div key={i}>
          <Shimmer className="aspect-[2/3] rounded-[var(--radius-card)]" />
          <Shimmer className="mt-3 h-4 w-3/4" />
        </div>
      ))}
    </div>
  );
}
