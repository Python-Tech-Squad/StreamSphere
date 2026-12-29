import { Basket, Loupe, Plug, Drawer } from '@lucasmarkes/hairline/react';

const FIGURES = { basket: Basket, loupe: Loupe, plug: Plug, drawer: Drawer };

/** Centered interactive illustration + message for empty, error and no-result states. */
export function EmptyState({ figure, label, children }: { figure: keyof typeof FIGURES; label: string; children: React.ReactNode }) {
  const F = FIGURES[figure];
  return (
    <div className="flex flex-col items-center rounded-[1.75rem] border border-line bg-surface px-6 py-12 text-center">
      <F theme="dark" intensity={0.7} label={label} className="w-[clamp(12rem,22vw,20rem)] max-w-full" />
      <div className="mt-4 max-w-sm text-lg font-bold">{children}</div>
    </div>
  );
}
