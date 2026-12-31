'use client';
import { usePathname } from 'next/navigation';
import { Segmented } from './Segmented';

const TABS = [
  { href: '/faq', label: 'FAQ' },
  { href: '/reviews', label: 'Reviews' },
  { href: '/terms', label: 'Terms' },
  { href: '/privacy', label: 'Privacy' },
];

export function InfoTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Help and policies">
      <Segmented preload id="info" items={TABS.map((t) => ({ ...t, active: path === t.href }))} />
    </nav>
  );
}
