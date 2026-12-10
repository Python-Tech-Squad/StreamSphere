import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { apiGet } from '@/lib/api';
import { Row, ProviderLogo } from '@/components/TitleCard';
import { WatchlistButton } from '@/components/WatchlistButton';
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

export default async function TitlePage({ params }: P) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const t = await apiGet<Detail>(`/titles/${id}`);
  if (!t) notFound();
  const year = t.releaseDate?.slice(0, 4);
  const groups = ['FLATRATE', 'FREE', 'ADS', 'RENT', 'BUY']
    .map((o) => [o, t.availability.filter((a) => a.offerType === o)] as const)
    .filter(([, a]) => a.length);
  const directors = t.cast.filter((c) => c.role !== 'CAST');
  const cast = t.cast.filter((c) => c.role === 'CAST');

  return (
    <article>
      <div className="relative -mx-4 -mt-6 mb-8 overflow-hidden px-4 pb-6 pt-24 sm:pt-40">
        {t.backdropUrl && <img src={t.backdropUrl} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />}
        <div className="absolute inset-0 bg-gradient-to-t from-bg to-transparent" />
        <div className="relative flex gap-6">
          {t.posterUrl && <img src={t.posterUrl} alt={t.name} className="hidden w-44 rounded-lg shadow-xl sm:block" />}
          <div className="self-end">
            <h1 className="text-3xl font-bold sm:text-4xl">{t.name}</h1>
            <p className="mt-2 text-muted">
              {[
                year,
                t.runtime && `${t.runtime} min`,
                LANGS[t.language] ?? t.language.toUpperCase(),
                t.type === 'SERIES' ? 'Series' : 'Movie',
              ]
                .filter(Boolean)
                .join(' · ')}
              {t.rating != null && ` · ⭐ ${t.rating.toFixed(1)}`}
            </p>
            <p className="mt-1 text-sm text-muted">{t.genres.map((g) => g.name).join(', ')}</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <WatchlistButton titleId={t.id} initial={t.inWatchlist} />
              {t.trailerUrl && (
                <a href={t.trailerUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost">
                  ▶ Trailer
                </a>
              )}
            </div>
          </div>
        </div>
      </div>

      <section className="mb-10 rounded-xl bg-surface p-5">
        <h2 className="mb-4 text-lg font-semibold">Where to watch</h2>
        {groups.length ? (
          groups.map(([offer, list]) => (
            <div key={offer} className="mb-3 flex flex-wrap items-center gap-3">
              <span className="w-24 text-sm text-muted">{OFFER_LABEL[offer]}</span>
              {list.map((a) => (
                <a
                  key={a.provider.id}
                  href={t.watchLink ?? '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`chip hover:border-primary ${a.owned ? 'chip-on' : ''}`}
                >
                  <ProviderLogo p={a.provider} /> {a.provider.name}
                  {a.owned && <span className="text-xs text-ok">✓ you have</span>}
                </a>
              ))}
            </div>
          ))
        ) : (
          <p className="text-sm text-muted">Not currently available to stream in India.</p>
        )}
        {t.watchLink && (
          <a href={t.watchLink} target="_blank" rel="noopener noreferrer" className="btn-primary mt-3">
            Watch now →
          </a>
        )}
      </section>

      {t.overview && (
        <section className="mb-10 max-w-3xl">
          <h2 className="mb-2 text-lg font-semibold">Overview</h2>
          <p className="text-muted">{t.overview}</p>
        </section>
      )}

      {(cast.length > 0 || directors.length > 0) && (
        <section className="mb-10">
          <h2 className="mb-3 text-lg font-semibold">Cast & crew</h2>
          {directors.length > 0 && (
            <p className="mb-3 text-sm text-muted">
              {directors.map((d) => `${d.name} (${d.role === 'DIRECTOR' ? 'Director' : 'Creator'})`).join(', ')}
            </p>
          )}
          <div className="no-scrollbar flex gap-4 overflow-x-auto">
            {cast.map((c) => (
              <div key={c.id} className="w-24 shrink-0 text-center">
                <div className="mx-auto h-20 w-20 overflow-hidden rounded-full bg-surface-2">
                  {c.profileUrl && <img src={c.profileUrl} alt={c.name} loading="lazy" className="h-full w-full object-cover" />}
                </div>
                <p className="mt-2 truncate text-xs font-medium">{c.name}</p>
                <p className="truncate text-xs text-muted">{c.character}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <Row title="More like this" items={t.similar} />
    </article>
  );
}
