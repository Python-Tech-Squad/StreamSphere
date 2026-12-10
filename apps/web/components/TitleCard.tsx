import Link from 'next/link';
import type { TitleCard as T } from '@/lib/types';

export function ProviderLogo({ p, size = 20 }: { p: { name: string; logoUrl: string | null }; size?: number }) {
  return p.logoUrl ? (
    <img src={p.logoUrl} alt={p.name} title={p.name} width={size} height={size} className="rounded" />
  ) : (
    <span title={p.name} className="grid place-items-center rounded bg-surface-2 text-[10px]" style={{ width: size, height: size }}>
      {p.name[0]}
    </span>
  );
}

export function TitleCard({ t }: { t: T }) {
  return (
    <Link href={`/title/${t.id}`} className="group block w-full">
      <div className="relative aspect-[2/3] overflow-hidden rounded-lg bg-surface">
        {t.posterUrl ? (
          <img src={t.posterUrl} alt={t.name} loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />
        ) : (
          <div className="grid h-full place-items-center p-2 text-center text-sm text-muted">{t.name}</div>
        )}
        {t.rating != null && (
          <span className="absolute right-1.5 top-1.5 rounded bg-black/70 px-1.5 text-xs">⭐ {t.rating.toFixed(1)}</span>
        )}
      </div>
      <p className="mt-2 truncate text-sm font-medium">{t.name}</p>
      <div className="mt-1 flex items-center gap-1">
        {t.providers.slice(0, 4).map((p) => (
          <ProviderLogo key={p.id} p={p} size={18} />
        ))}
        {t.year && <span className="ml-auto text-xs text-muted">{t.year}</span>}
      </div>
    </Link>
  );
}

export function Row({ title, items, href }: { title: string; items: T[]; href?: string }) {
  if (!items.length) return null;
  return (
    <section className="mb-10">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-xl font-semibold">{title}</h2>
        {href && (
          <Link href={href} className="text-sm text-muted hover:text-text">
            See all →
          </Link>
        )}
      </div>
      <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4">
        {items.map((t) => (
          <div key={t.id} className="w-32 shrink-0 sm:w-40">
            <TitleCard t={t} />
          </div>
        ))}
      </div>
    </section>
  );
}

export function Grid({ items }: { items: T[] }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
      {items.map((t) => (
        <TitleCard key={t.id} t={t} />
      ))}
    </div>
  );
}
