'use client';
import { useEffect, useRef } from 'react';

const CELL = 13; // CSS px per square
const BONE = [236, 235, 230];
const DARK = [24, 24, 25];
const TINTS = [
  [150, 160, 182], // blue-grey
  [176, 150, 160], // mauve
  [150, 178, 120], // brand green, muted
];

/**
 * Pixel mosaic that dissolves the dark page into the light footer panel along a curved front — low on the
 * left, rising to the right. Drawn on a canvas (thousands of squares would bloat the HTML as SVG) from a
 * fixed seed, and redrawn only when the width changes. Purely decorative.
 */
export function PixelMosaic({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const draw = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      // Draw in device pixels with snapped edges so neighbouring squares never leave seams.
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const px = (v: number) => Math.round(v * CELL * dpr);

      const cols = Math.ceil(w / CELL);
      const rows = Math.ceil(h / CELL);
      let seed = 20261215;
      const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
      const BLOCK = 4; // clumped value noise, one value per 4x4 squares
      const coarse = Array.from({ length: Math.ceil(rows / BLOCK) + 1 }, () => Array.from({ length: Math.ceil(cols / BLOCK) + 1 }, rand));
      const smooth = (e0: number, e1: number, x: number) => {
        const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
        return t * t * (3 - 2 * t);
      };

      for (let r = 0; r < rows; r++) {
        const y = r / (rows - 1);
        for (let c = 0; c < cols; c++) {
          const u = c / Math.max(1, cols - 1);
          const front = 1.02 - 0.62 * u + 0.16 * u * u + 0.035 * Math.sin(u * Math.PI * 3 + 0.6);
          const block = coarse[Math.floor(r / BLOCK)][Math.floor(c / BLOCK)];
          // The last rows always reach the panel colour, so there is no edge where the panel begins.
          const k = Math.max(smooth(front - 0.78, front + 0.1, y + (block - 0.5) * 0.14 + (rand() - 0.5) * 0.1), smooth(0.78, 0.98, y));
          const roll = rand();
          if (k < 0.035) continue;
          let rgb = k > 0.985 ? BONE : DARK.map((d, i) => d + (BONE[i] - d) * k);
          if (roll < 0.14 && k > 0.25 && k < 0.9) {
            const t = TINTS[Math.floor(roll * 100) % TINTS.length];
            rgb = rgb.map((v, i) => v + (t[i] - v) * 0.3);
          }
          ctx.fillStyle = `rgb(${rgb.map(Math.round).join(' ')})`;
          const x0 = px(c);
          const x1 = px(c + 1);
          const y0 = px(r);
          const y1 = px(r + 1);
          ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
        }
      }
    };
    draw();
    let lastW = canvas.clientWidth;
    const ro = new ResizeObserver(() => {
      if (canvas.clientWidth !== lastW) {
        lastW = canvas.clientWidth;
        draw();
      }
    });
    ro.observe(canvas);
    return () => ro.disconnect();
  }, []);

  return <canvas ref={ref} aria-hidden className={`block w-full ${className}`} />;
}
