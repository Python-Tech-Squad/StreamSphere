'use client';
import { useLayoutEffect, useRef } from 'react';

const REACH = 95; // how far the pointer is felt
const BLEED = 90; // room around the text for flying particles
const FRAME = 1000 / 60;
const HANDOVER = 1500; // ms; a title that left longer ago is not on people's mind any more

type Group = { color: string; p: Float32Array };
/** The title that was just taken off the page, with its canvas corner in page coordinates. */
let previous: { groups: Group[]; x: number; y: number; at: number } | null = null;

/**
 * A page title made of particles: they fly together once, and the pointer stirs them like sand. When one title replaces
 * another, the particles of the old one move over and form the new one.
 * The real heading stays in the page for screen readers and search, and is what people see without scripts or with
 * reduced motion.
 */
export function ParticleTitle({ lines }: { lines: [string, string] }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  // A layout effect, so the next title takes over before the browser paints and nothing flashes in between.
  useLayoutEffect(() => {
    const h = heading.current;
    const c = canvas.current;
    const ctx = c?.getContext('2d', { willReadFrequently: true });
    if (!h || !c || !ctx || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // Per particle: x, y, speed x, speed y, home x, home y. Grouped by line, so each colour is set once per frame.
    let groups: Group[] = [];
    let raf = 0;
    let last = 0;
    let width = 0;
    let gap = 0; // average distance between particles, in CSS pixels
    let stopped = false;
    let bleed = { x: 0, right: 0, y: BLEED };
    // The hand glides after the real pointer (tx, ty), so jumps between two mouse events become one smooth stroke.
    const hand = { on: false, tx: 0, ty: 0, x: 0, y: 0, vx: 0, vy: 0, force: 0 };

    const build = (intro: boolean) => {
      const box = h.getBoundingClientRect();
      const dpr = Math.min(devicePixelRatio || 1, 2);
      const page = document.documentElement.clientWidth;
      width = box.width;
      gap = Math.min(1.8, Math.max(1.1, parseFloat(getComputedStyle(h).fontSize) / 60)); // finer on phones, where letters are small
      const from = intro && previous && performance.now() - previous.at < HANDOVER ? previous : null;
      // Wide enough for the old title too, so none of its particles is cut off on the way.
      let reach = 0;
      for (const { p } of from?.groups ?? [])
        for (let i = 0; i < p.length; i += 6) reach = Math.max(reach, p[i] + from!.x - scrollX + 20 - box.right);
      bleed = {
        x: Math.max(0, Math.min(BLEED, box.left)),
        right: Math.max(0, Math.min(Math.max(BLEED, reach), page - box.right)),
        y: BLEED,
      };
      const w = Math.ceil(box.width + bleed.x + bleed.right);
      const ht = Math.ceil(box.height + bleed.y * 2);
      c.width = w * dpr;
      c.height = ht * dpr;
      Object.assign(c.style, { display: 'block', left: `${-bleed.x}px`, top: `${-bleed.y}px`, width: `${w}px`, height: `${ht}px` });

      groups = [...h.querySelectorAll<HTMLElement>('[data-line]')].map((el, line) => {
        const css = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, c.width, c.height);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
        ctx.letterSpacing = css.letterSpacing === 'normal' ? '0px' : css.letterSpacing;
        ctx.fillStyle = '#fff';
        const m = ctx.measureText(el.textContent ?? '');
        const baseline = r.top - box.top + (r.height + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
        ctx.fillText(el.textContent ?? '', r.left - box.left + bleed.x, baseline + bleed.y);
        const { data } = ctx.getImageData(0, 0, c.width, c.height);
        const out: number[] = [];
        for (let col = 0; col < w; col += gap)
          for (let row = 0; row < ht; row += gap) {
            // Off the grid by a random amount, so the letters look like sand and not like an LED board.
            const x = Math.min(col + Math.random() * gap, w - 1);
            const y = Math.min(row + Math.random() * gap, ht - 1);
            if (data[(Math.floor(y * dpr) * c.width + Math.floor(x * dpr)) * 4 + 3] < 128) continue;
            const angle = Math.random() * Math.PI * 2;
            const far = intro ? 40 + Math.random() * 220 : 0;
            // Never below the title, where the intro text stands.
            const fromY = Math.min(y + Math.sin(angle) * far * 0.6, Math.max(y, box.height + bleed.y));
            out.push(x + Math.cos(angle) * far, fromY, 0, 0, x, y);
          }
        const p = new Float32Array(out);
        const old = from?.groups[line]?.p;
        if (from && old?.length) {
          // Both lists run from left to right, so the letters flow into each other; the spin loosens them on the way.
          const dx = from.x - (box.left + scrollX - bleed.x);
          const dy = from.y - (box.top + scrollY - bleed.y);
          const count = p.length / 6;
          for (let i = 0; i < count; i++) {
            const o = Math.floor((i * (old.length / 6)) / count) * 6;
            const angle = Math.random() * Math.PI * 2;
            const speed = 2 + Math.random() * 7;
            p[i * 6] = old[o] + dx;
            p[i * 6 + 1] = old[o + 1] + dy;
            p[i * 6 + 2] = Math.cos(angle) * speed;
            p[i * 6 + 3] = Math.sin(angle) * speed;
          }
        }
        return { color: el.dataset.color!, p };
      });
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      h.dataset.particles = 'on';
      draw(); // now, or the text measured above would show for a frame
      wake();
    };

    const draw = () => {
      ctx.clearRect(0, 0, c.width, c.height);
      for (const { color, p } of groups) {
        ctx.fillStyle = color;
        const dot = gap * 0.95;
        for (let i = 0; i < p.length; i += 6) ctx.fillRect(p[i], p[i + 1], dot, dot);
      }
    };

    const step = () => {
      const px = hand.x;
      const py = hand.y;
      hand.x += (hand.tx - hand.x) * 0.35;
      hand.y += (hand.ty - hand.y) * 0.35;
      hand.vx += (hand.x - px - hand.vx) * 0.4;
      hand.vy += (hand.y - py - hand.vy) * 0.4;
      const speed = Math.min(Math.hypot(hand.vx, hand.vy), 24);
      // A still hand only rests on the sand; a moving one digs in. Force fades in and out, so nothing snaps.
      hand.force += ((hand.on ? 0.35 + speed * 0.05 : 0) - hand.force) * 0.12;
      let moving = hand.force > 0.01 && (speed > 0.05 || Math.abs((hand.on ? 0.35 : 0) - hand.force) > 0.01);

      for (const { p } of groups)
        for (let i = 0; i < p.length; i += 6) {
          const weight = 0.55 + ((i * 0.103) % 1) * 0.9; // light grains fly further and come home later
          const dx = p[i] - hand.x;
          const dy = p[i + 1] - hand.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < REACH * REACH && hand.force > 0.01) {
            const d = Math.sqrt(d2) || 1;
            const near = (1 - d / REACH) ** 2;
            const push = (near * hand.force * 3.2) / weight;
            const drag = (near * 0.16) / weight;
            p[i + 2] += (dx / d) * push + hand.vx * drag;
            p[i + 3] += (dy / d) * push + hand.vy * drag;
          }
          const pull = 0.022 * weight;
          p[i + 2] = (p[i + 2] + (p[i + 4] - p[i]) * pull) * 0.86;
          p[i + 3] = (p[i + 3] + (p[i + 5] - p[i + 1]) * pull) * 0.86;
          p[i] += p[i + 2];
          p[i + 1] += p[i + 3];
          if (Math.abs(p[i + 2]) + Math.abs(p[i + 3]) > 0.04) moving = true;
        }
      return moving;
    };

    const frame = (now: number) => {
      // The same speed on 60 and 120 Hz screens; at most 3 steps after a pause.
      const steps = Math.min(3, Math.floor((now - last) / FRAME + 0.1));
      let moving = true;
      if (steps > 0) {
        last = steps === 3 ? now : last + steps * FRAME; // keep the remainder, or 144 Hz screens would run slow
        for (let i = 0; i < steps; i++) moving = step();
        draw();
      }
      raf = moving ? requestAnimationFrame(frame) : 0; // idle once every particle is home
    };
    const wake = () => {
      if (raf) return;
      last = performance.now() - FRAME;
      raf = requestAnimationFrame(frame);
    };

    const move = (e: PointerEvent) => {
      const r = c.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      const near = x > -REACH && y > -REACH && x < r.width + REACH && y < r.height + REACH;
      if (!near && !hand.on) return;
      if (near && !hand.on && hand.force < 0.02) Object.assign(hand, { x, y, vx: 0, vy: 0 }); // starts where it enters
      Object.assign(hand, { on: near, tx: x, ty: y });
      wake();
    };
    const leave = () => {
      hand.on = false;
      wake();
    };

    const resize = new ResizeObserver(() => {
      const now = h.getBoundingClientRect().width;
      if (!now || Math.abs(now - width) <= 1) return; // width 0: the page is hidden while the next one opens
      build(!groups.length);
    });
    const start = () => {
      if (stopped) return;
      resize.observe(h); // also fires once at the start, which plays the intro
      window.addEventListener('pointermove', move, { passive: true });
      window.addEventListener('pointerup', leave, { passive: true }); // a finger that lifted no longer pushes
      document.documentElement.addEventListener('pointerleave', leave);
    };
    if (previous && document.fonts.status === 'loaded') {
      build(true);
      start();
    } else document.fonts.ready.then(start);
    return () => {
      stopped = true;
      const r = c.getBoundingClientRect();
      if (groups.length && r.width) previous = { groups, x: r.left + scrollX, y: r.top + scrollY, at: performance.now() };
      cancelAnimationFrame(raf);
      resize.disconnect();
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', leave);
      document.documentElement.removeEventListener('pointerleave', leave);
      delete h.dataset.particles;
    };
  }, []);

  return (
    <div className="relative">
      <h1
        ref={heading}
        className="group/title text-[clamp(3.25rem,10vw,8rem)] leading-[1.04] font-extrabold tracking-[-0.02em] data-[particles]:cursor-default data-[particles]:text-transparent data-[particles]:select-none"
      >
        <span data-line data-color="#f5f5f7" className="block w-fit whitespace-nowrap">
          {lines[0]}
        </span>{' '}
        <span
          data-line
          data-color="#7fff00"
          className="block w-fit whitespace-nowrap text-primary-text group-data-[particles]/title:text-transparent"
        >
          {lines[1]}
        </span>
      </h1>
      <canvas ref={canvas} aria-hidden className="pointer-events-none absolute hidden" />
    </div>
  );
}
