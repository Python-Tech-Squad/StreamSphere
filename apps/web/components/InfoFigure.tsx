'use client';
import { Cabinet, Dish, Padlock } from '@lucasmarkes/hairline/react';

const FIGURES = { dish: Dish, cabinet: Cabinet, padlock: Padlock };

/** Interactive line drawing beside a page title, in the style of the home page and the empty states. */
export function InfoFigure({ figure, label }: { figure: keyof typeof FIGURES; label: string }) {
  const F = FIGURES[figure];
  return (
    <div className="hidden shrink-0 md:block">
      <F theme="dark" intensity={0.7} label={label} className="size-72" />
    </div>
  );
}
