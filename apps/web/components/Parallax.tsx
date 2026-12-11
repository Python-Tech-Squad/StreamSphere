'use client';
import { useRef } from 'react';
import Image from 'next/image';
import { motion, useScroll, useTransform } from 'motion/react';

/** Backdrop that drifts and fades as the page scrolls. */
export function ParallaxBackdrop({ src }: { src: string | null }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], ['0%', '25%']);
  const scale = useTransform(scrollYProgress, [0, 1], [1.05, 1.15]);
  const opacity = useTransform(scrollYProgress, [0, 0.9], [0.75, 0.15]);
  return (
    <div ref={ref} className="absolute inset-0 overflow-hidden">
      {src && (
        <motion.div style={{ y, scale, opacity }} className="absolute inset-0 will-change-transform">
          <Image src={src} alt="" fill priority sizes="100vw" quality={70} className="object-cover" />
        </motion.div>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-black/30" />
      <div className="absolute inset-0 bg-gradient-to-r from-black/80 to-transparent" />
    </div>
  );
}
