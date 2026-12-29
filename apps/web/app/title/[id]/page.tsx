import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { BadgeCheck, ExternalLink, Play, UserRound } from 'lucide-react';
import { apiGetStatus, isDown } from '@/lib/api';
import { Row, ProviderLogo, Rating } from '@/components/TitleCard';
import { WatchlistButton } from '@/components/WatchlistButton';
import { ParallaxBackdrop } from '@/components/Parallax';
import { ServerWaking } from '@/components/ServerWaking';
import { LANGS, OFFER_LABEL, type TitleCard } from '@/lib/types';

interface Detail {
  id: number;
  tmdbId: number | null;
  tvmazeId: number | null;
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
  const { id } = await params;
  if (!/^\d+$/.test(id)) return { title: 'Not found' };
  const { data: t, status } = await apiGetStatus<Detail>(`/titles/${id}`);
  if (isDown(status)) return {}; // keeps the site's default title
  if (!t) return { title: 'Not found' };
  const year = t.releaseDate ? ` (${new Date(t.releaseDate).getUTCFullYear()})` : '';
  const apps = [...new Set(t.availability.map((a) => a.provider.name))].slice(0, 3).join(', ');
  const about = [apps && `Listed on ${apps} in India.`, t.overview].filter(Boolean).join(' ');
  return {
    title: `${t.name}${year}: where to watch in India | StreamSphere`,
    description: about.length > 160 ? `${about.slice(0, 157).trimEnd()}…` : about || undefined,
  };
}

const runtime = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`);

export default async function TitlePage({ params }: P) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const { data: t, status } = await apiGetStatus<Detail>(`/titles/${id}`);
  if (isDown(status)) return <ServerWaking />;
  if (!t) notFound();
  const crew = t.cast.filter((c) => c.role !== 'CAST');
  const cast = t.cast.filter((c) => c.role === 'CAST');
  const meta = [
    t.releaseDate?.slice(0, 4),
    t.runtime && runtime(t.runtime),
    LANGS[t.language] ?? t.language.toUpperCase(),
    t.type === 'SERIES' ? 'Series' : 'Film',
  ].filter(Boolean);

  const fullDate = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  const isSeries = t.type === 'SERIES';
  const facts = [
    t.releaseDate && [isSeries ? 'First episode' : 'Release date', fullDate.format(new Date(t.releaseDate))],
    t.runtime && [isSeries ? 'Episode length' : 'Runtime', runtime(t.runtime)],
    ['Language', LANGS[t.language] ?? t.language.toUpperCase()],
    t.genres.length && ['Genres', t.genres.map((g) => g.name).join(', ')],
    ['Type', isSeries ? 'Series' : 'Movie'],
  ].filter(Boolean) as [string, string][];
  // Ratings come from whichever source supplied this title's data.
  const ratingSource = t.tmdbId
    ? {
        name: 'TMDB',
        logo: 'https://t2.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=https://www.themoviedb.org&size=128',
      }
    : {
        name: 'TVmaze',
        logo: 'https://t2.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=https://www.tvmaze.com&size=128',
      };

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

      <section className="shell -mt-2 mb-14 grid gap-4 lg:grid-cols-3">
        {/* Where to watch */}
        <div className="rounded-[1.75rem] border border-line bg-surface p-5 sm:p-7 lg:col-span-2">
          <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">Where to watch</h2>
          {t.availability.length ? (
            <ul className="mt-5 grid gap-2.5 sm:grid-cols-2">
              {t.availability.map((a) => {
                const body = (
                  <>
                    <ProviderLogo p={a.provider} size={52} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base font-extrabold leading-tight">{a.provider.name}</span>
                      <span className="mt-0.5 block text-sm font-semibold text-muted">{OFFER_LABEL[a.offerType] ?? a.offerType}</span>
                      {a.owned && (
                        <span className="mt-1 inline-flex items-center gap-1 text-xs font-extrabold text-primary-text">
                          <BadgeCheck className="size-3.5" aria-hidden /> Included in your plan
                        </span>
                      )}
                    </span>
                  </>
                );
                const cls = `group flex items-center gap-4 rounded-2xl border p-3 transition-all duration-300 ${
                  a.owned ? 'border-primary/40 bg-primary/[0.07]' : 'border-line bg-surface-2'
                }`;
                return (
                  <li key={`${a.provider.id}-${a.offerType}`}>
                    {t.watchLink ? (
                      <a
                        href={t.watchLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`${cls} hover:-translate-y-0.5 hover:border-white/25`}
                      >
                        {body}
                        <ExternalLink className="size-4 shrink-0 text-muted transition group-hover:text-white" aria-hidden />
                      </a>
                    ) : (
                      <div className={cls}>{body}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-3 font-medium text-muted">Not streaming in India right now. Add it to your watchlist and check back later.</p>
          )}
        </div>

        <div className="grid gap-4">
          {/* Ratings */}
          <div className="rounded-[1.75rem] border border-line bg-surface p-5 sm:p-7">
            <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">Ratings</h2>
            {t.rating != null ? (
              <div className="mt-4 flex items-center gap-4">
                <ProviderLogo p={{ name: ratingSource.name, logoUrl: ratingSource.logo }} size={44} />
                <div>
                  <p className="text-3xl font-extrabold tabular-nums tracking-tight">
                    {t.rating.toFixed(1)}
                    <span className="text-lg text-muted">/10</span>
                  </p>
                  <p className="text-sm font-bold text-muted">{ratingSource.name} users</p>
                </div>
                <div className="ml-auto hidden h-2 w-24 overflow-hidden rounded-full bg-surface-3 sm:block" aria-hidden>
                  <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, t.rating * 10)}%` }} />
                </div>
              </div>
            ) : (
              <p className="mt-3 font-medium text-muted">No ratings yet.</p>
            )}
          </div>

          {/* Details */}
          <div className="rounded-[1.75rem] border border-line bg-surface p-5 sm:p-7">
            <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">Details</h2>
            <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm">
              {facts.map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="font-semibold text-muted">{k}</dt>
                  <dd className="font-bold">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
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
                    <span className="grid h-full place-items-center text-muted">
                      <UserRound className="size-10" aria-hidden />
                    </span>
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
