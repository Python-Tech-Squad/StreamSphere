'use client';
import { useEffect, useRef } from 'react';
import { Cabinet, Dish, Padlock } from '@lucasmarkes/hairline/react';

const FIGURES = { dish: Dish, cabinet: Cabinet, padlock: Padlock };
type Name = keyof typeof FIGURES;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** The whole window mapped onto one side of the drawing: its middle stays on the figure's middle, its edges on the edges. */
function spread(at: number, middle: number, end: number, size: number) {
  const share = at < middle ? (at - middle) / Math.max(middle, 1) : (at - middle) / Math.max(end - middle, 1);
  return (size / 2) * (1 + clamp(share, -1, 1));
}

/** Where on the 400 x 320 drawing the figure should think the pointer is. */
function aim(figure: Name, x: number, y: number, box: DOMRect): [number, number] {
  if (figure !== 'cabinet')
    return [spread(x, box.left + box.width / 2, innerWidth, 400), spread(y, box.top + box.height / 2, innerHeight, 320)];
  // The rack only reads the pointer's height on its own faces, so aim at a column on its side panel (x 255), where
  // y 118 is the top blade and y 276 the bottom one. Over the rack that is the blade under the pointer, following the
  // slope of both faces; to its left or right it becomes the pointer's height in the window.
  const [TOP, BOTTOM] = [118, 276];
  const px = ((x - box.left) / box.width) * 400;
  const py = ((y - box.top) / box.height) * 320;
  const under = clamp(py + Math.abs(px - 242) / 2 - 6.5, TOP, BOTTOM);
  const away = clamp(Math.max(box.left - x, x - box.right) / box.width, 0, 1);
  const height = TOP + (BOTTOM - TOP) * clamp(y / innerHeight, 0, 1);
  return [255, under + (height - under) * away];
}

/**
 * Interactive line drawing beside a page title. It follows the pointer anywhere on the page and stays where the
 * pointer left it. The library alone follows only over the drawing and then returns to its first pose, so the drawing
 * ignores the real pointer and gets its moves, and never a leave, from here.
 */
export function InfoFigure({ figure, label }: { figure: Name; label: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const F = FIGURES[figure];

  useEffect(() => {
    const follow = (e: PointerEvent) => {
      const stage = wrap.current?.firstElementChild;
      const box = stage?.getBoundingClientRect();
      if (!stage || !box?.width) return; // hidden on phones
      const [x, y] = aim(figure, e.clientX, e.clientY, box);
      stage.dispatchEvent(
        new PointerEvent('pointermove', {
          clientX: box.left + (x / 400) * box.width,
          clientY: box.top + (y / 320) * box.height,
          pointerType: 'mouse',
        }),
      );
    };
    window.addEventListener('pointermove', follow, { passive: true });
    return () => window.removeEventListener('pointermove', follow);
  }, [figure]);

  return (
    <div ref={wrap} className="rise-in pointer-events-none hidden shrink-0 sm:block">
      <F theme="dark" intensity={0.7} label={label} className="w-[clamp(10rem,26vw,26rem)]" />
    </div>
  );
}
