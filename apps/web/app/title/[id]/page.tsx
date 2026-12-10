import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ExternalLink, Play } from 'lucide-react';
import { apiGet } from '@/lib/api';
import { Row, ProviderLogo, Rating } from '@/components/TitleCard';
import { WatchlistButton } from '@/components/WatchlistButton';
import { ParallaxBackdrop } from '@/components/Parallax';
import { LANGS, OFFER_LABEL, type TitleCard } from '@/lib/types';

interface Detail {
  id: number;
  name: string;
  type: string;
  overview: string | null;
  language: string;
  releaseDate: string | null;
  runtime: number | null;
  rating: number | null;
  posterUrl: string | null;
  backdropUrl: string | null;
  trailerUrl: string | null;
  watchLink: string | null;
  genres: { id: number; name: string }[];
  cast: { id: number; name: string; profileUrl: string | null; role: string; character: string | null }[];
  availability: { offerType: string; owned: boolean; provider: { id: number; name: string; logoUrl: string | null } }[];
  inWatchlist: 'WANT' | 'WATCHING' | 'WATCHED' | null;
  similar: TitleCard[];
}

type P = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const t = await apiGet<Detail>(`/titles/${(await params).id}`);
  return { title: t ? `${t.name} — where to watch | StreamSphere` : 'Not found' };
}

const runtime = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`);

export default async function TitlePage({ params }: P) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const t = await apiGet<Detail>(`/titles/${id}`);
  if (!t) notFound();
  const groups = ['FLATRATE', 'FREE', 'ADS', 'RENT', 'BUY']
    .map((o) => [o, t.availability.filter((a) => a.offerType === o)] as const)
    .filter(([, a]) => a.length);
  const crew = t.cast.filter((c) => c.role !== 'CAST');
  const cast = t.cast.filter((c) => c.role === 'CAST');
  const meta = [
    t.releaseDate?.slice(0, 4),
    t.runtime && runtime(t.runtime),
    LANGS[t.language] ?? t.language.toUpperCase(),
    t.type === 'SERIES' ? 'Series' : 'Film',
  ].filter(Boolean);

  return (
    <article>
      <section className="relative min-h-[82svh] overflow-hidden">
        <ParallaxBackdrop src={t.backdropUrl} />
        <div className="shell relative flex min-h-[82svh] flex-col justify-end gap-8 pb-12 pt-28 md:flex-row md:items-end">
          {t.posterUrl && (
            <img
              src={t.posterUrl}
              alt={t.name}
              className="hidden w-60 shrink-0 rounded-[1.5rem] shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)] ring-1 ring-white/10 md:block lg:w-72"
            />
          )}
          <div className="max-w-3xl">
            <div className="flex flex-wrap gap-2">
              {t.genres.map((g) => (
                <span
                  key={g.id}
                  className="rounded-full bg-white/10 px-3 py-1 text-xs font-extrabold uppercase tracking-wider backdrop-blur"
                >
                  {g.name}
                </span>
              ))}
            </div>
            <h1 className="mt-4 text-5xl font-extrabold leading-[0.95] tracking-[-0.035em] sm:text-6xl lg:text-7xl">{t.name}</h1>
            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-base font-bold text-white/80">
              <Rating value={t.rating} className="text-lg" />
              {meta.map((m) => (
                <span key={String(m)} className="before:mr-3 before:text-white/30 before:content-['•'] first:before:hidden">
                  {m}
                </span>
              ))}
            </div>
            {t.overview && <p className="mt-5 max-w-2xl text-lg font-medium leading-relaxed text-white/85">{t.overview}</p>}
            {crew.length > 0 && (
              <p className="mt-3 text-sm font-semibold text-muted">
                {crew.map((d) => `${d.name} · ${d.role === 'DIRECTOR' ? 'Director' : 'Creator'}`).join('   ')}
              </p>
            )}
            <div className="mt-7 flex flex-wrap gap-3">
              {t.watchLink && (
                <a href={t.watchLink} target="_blank" rel="noopener noreferrer" className="btn-primary px-6 py-3 text-base">
                  <Play className="size-5 fill-current" /> Watch now
                </a>
              )}
              <WatchlistButton titleId={t.id} name={t.name} initial={t.inWatchlist} />
              {t.trailerUrl && (
                <a href={t.trailerUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost px-6 py-3 text-base">
                  Trailer <ExternalLink className="size-4" />
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="shell -mt-2 mb-14">
        <div className="rounded-[1.75rem] border border-line bg-surface p-5 sm:p-7">
          <h2 className="text-2xl font-extrabold tracking-tight">Where to watch</h2>
          {groups.length ? (
            <div className="mt-5 grid gap-5 lg:grid-cols-2">
              {groups.map(([offer, list]) => (
                <div key={offer}>
                  <p className="mb-2 text-xs font-extrabold uppercase tracking-[0.16em] text-muted">{OFFER_LABEL[offer]}</p>
                  <div className="flex flex-wrap gap-2.5">
                    {list.map((a) => (
                      <a
                        key={a.provider.id}
                        href={t.watchLink ?? '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`group flex items-center gap-3 rounded-2xl border py-2 pl-2 pr-4 font-bold transition-all duration-300 hover:-translate-y-0.5 ${
                          a.owned ? 'border-ok/50 bg-ok/10' : 'border-line bg-surface-2 hover:border-white/25'
                        }`}
                      >
                        <ProviderLogo p={a.provider} size={36} />
                        <span>
                          <span className="block text-sm leading-tight">{a.provider.name}</span>
                          {a.owned && <span className="block text-xs text-ok">Included in your plan</span>}
                        </span>
                        <ExternalLink className="size-4 text-muted transition group-hover:text-white" />
                      </a>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-3 font-semibold text-muted">Not currently available to stream in India.</p>
          )}
        </div>
      </section>

      {cast.length > 0 && (
        <section className="shell mb-14">
          <h2 className="mb-5 text-2xl font-extrabold tracking-tight sm:text-[28px]">Cast</h2>
          <div className="no-scrollbar -mx-4 flex snap-x gap-5 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10">
            {cast.map((c) => (
              <div key={c.id} className="group w-28 shrink-0 snap-start text-center">
                <div className="mx-auto size-24 overflow-hidden rounded-full bg-surface-2 ring-1 ring-white/10 transition-transform duration-300 group-hover:scale-105">
                  {c.profileUrl ? (
                    <img src={c.profileUrl} alt={c.name} loading="lazy" className="h-full w-full object-cover" />
                  ) : (
                    <span className="grid h-full place-items-center text-2xl font-extrabold text-muted">{c.name[0]}</span>
                  )}
                </div>
                <p className="mt-3 truncate text-sm font-extrabold">{c.name}</p>
                <p className="truncate text-xs font-semibold text-muted">{c.character}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <Row title="More like this" items={t.similar} />
    </article>
  );
}
