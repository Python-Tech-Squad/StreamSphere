'use client';
import { useEffect, useRef } from 'react';

const CELL = 14; // px per glyph
const CHARS = '01{}<>/\\*+=;:#$%&@()[]~^StreamSphere';
const SHAPES = '●▲■◆✦◇○△';
const GREEN = [127, 255, 0];

type Trail = { x: number; y: number; born: number };
type Ripple = { x: number; y: number; born: number };

/**
 * A field of characters lit by slowly drifting glows. Moving the pointer over the parent leaves a fading
 * trail of light; clicking sends a ring of shapes rippling out from that point. Runs only while visible,
 * and draws a single still frame when the user prefers reduced motion. Purely decorative.
 */
export function GlyphBackground({ className = '', paused = false }: { className?: string; paused?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  // `paused` stops the animation (e.g. on the hidden side of a flip card) without tearing the canvas down.
  const pausedRef = useRef(paused);
  const resumeRef = useRef(() => {});
  useEffect(() => {
    pausedRef.current = paused;
    if (!paused) resumeRef.current();
  }, [paused]);

  useEffect(() => {
    const canvas = ref.current;
    const host = canvas?.parentElement;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !host || !ctx) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let w = 0;
    let h = 0;
    let cols = 0;
    let rows = 0;
    let glyphs: { ch: string; base: number }[] = [];
    const pick = (s: string) => s[Math.floor(Math.random() * s.length)];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = host.clientWidth;
      h = host.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(w / CELL);
      rows = Math.ceil(h / CELL);
      glyphs = Array.from({ length: cols * rows }, () => ({ ch: pick(CHARS), base: 0.05 + Math.random() * 0.07 }));
    };

    const trail: Trail[] = [];
    const ripples: Ripple[] = [];
    const TRAIL_MS = 900;
    const RIPPLE_MS = 1400;

    const local = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const onMove = (e: PointerEvent) => {
      const p = local(e);
      const last = trail[trail.length - 1];
      if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 10) trail.push({ ...p, born: performance.now() });
      if (trail.length > 40) trail.shift();
    };
    const onDown = (e: PointerEvent) => {
      ripples.push({ ...local(e), born: performance.now() });
      if (ripples.length > 4) ripples.shift();
    };

    const draw = (now: number) => {
      ctx.clearRect(0, 0, w, h);
      ctx.font = `600 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const t = now / 1000;
      // Three soft glows drifting on slow, out-of-phase paths.
      const glows = [
        { x: w * (0.3 + 0.25 * Math.sin(t * 0.21)), y: h * (0.3 + 0.2 * Math.cos(t * 0.17)), r: w * 0.45 },
        { x: w * (0.7 + 0.2 * Math.cos(t * 0.15 + 1)), y: h * (0.65 + 0.2 * Math.sin(t * 0.19 + 2)), r: w * 0.4 },
        { x: w * (0.5 + 0.3 * Math.sin(t * 0.11 + 4)), y: h * (0.9 + 0.1 * Math.cos(t * 0.13)), r: w * 0.35 },
      ];
      while (trail.length && now - trail[0].born > TRAIL_MS) trail.shift();
      while (ripples.length && now - ripples[0].born > RIPPLE_MS) ripples.shift();

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const g = glyphs[r * cols + c];
          const x = c * CELL + CELL / 2;
          const y = r * CELL + CELL / 2;
          let light = 0;
          for (const o of glows) light += 0.22 * Math.exp(-((x - o.x) ** 2 + (y - o.y) ** 2) / (o.r * o.r));
          for (const p of trail) {
            const life = 1 - (now - p.born) / TRAIL_MS;
            light += 0.9 * life * Math.exp(-((x - p.x) ** 2 + (y - p.y) ** 2) / 900);
          }
          let ch = g.ch;
          for (const rp of ripples) {
            const age = (now - rp.born) / RIPPLE_MS;
            const radius = age * Math.max(w, h) * 0.9;
            const d = Math.hypot(x - rp.x, y - rp.y);
            const band = Math.abs(d - radius);
            if (band < CELL * 1.2) {
              light += (1 - age) * (1 - band / (CELL * 1.2));
              ch = SHAPES[(c + r) % SHAPES.length];
            }
          }
          const a = Math.min(1, g.base + light);
          if (a < 0.04) continue;
          // Brightest glyphs warm toward white.
          const mix = Math.max(0, a - 0.7) / 0.3;
          ctx.fillStyle = `rgb(${GREEN.map((v) => Math.round(v + (255 - v) * mix * 0.6)).join(' ')} / ${a})`;
          ctx.fillText(ch, x, y);
        }
      }
      // A few glyphs change each frame so the field feels alive.
      if (!reduced) for (let i = 0; i < 3; i++) glyphs[Math.floor(Math.random() * glyphs.length)].ch = pick(CHARS);
    };

    resize();
    if (reduced) {
      draw(0);
      const ro = new ResizeObserver(() => {
        resize();
        draw(0);
      });
      ro.observe(host);
      return () => ro.disconnect();
    }

    let raf = 0;
    let visible = false;
    let last = 0;
    const loop = (now: number) => {
      if (pausedRef.current) {
        raf = 0;
        return;
      }
      if (now - last > 30) {
        last = now; // about 30 drawings a second are plenty for slow glows
        draw(now);
      }
      raf = requestAnimationFrame(loop);
    };
    resumeRef.current = () => {
      if (visible && !raf) raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      raf = visible && !pausedRef.current ? requestAnimationFrame(loop) : 0;
    });
    io.observe(host);
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    host.addEventListener('pointermove', onMove);
    host.addEventListener('pointerdown', onDown);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerdown', onDown);
    };
  }, []);

  return <canvas ref={ref} aria-hidden className={`pointer-events-none absolute inset-0 ${className}`} />;
}
