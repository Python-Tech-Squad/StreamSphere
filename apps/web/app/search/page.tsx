import Link from 'next/link';
import { apiGet, getMe } from '@/lib/api';
import { Grid } from '@/components/TitleCard';
import { LANGS, type Paged, type ProviderLite, type TitleCard } from '@/lib/types';

type SP = Record<string, string | undefined>;

export default async function Search({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const qs = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][]);
  const [res, providers, genres, me] = await Promise.all([
    apiGet<Paged<TitleCard>>(`/search?${qs}`),
    apiGet<ProviderLite[]>('/providers'),
    apiGet<{ id: number; name: string }[]>('/genres'),
    getMe(),
  ]);
  const page = Number(sp.page ?? 1);
  const pageLink = (p: number) => {
    const n = new URLSearchParams(qs);
    n.set('page', String(p));
    return `/search?${n}`;
  };

  return (
    <div className="gap-8 md:flex">
      <form className="mb-6 space-y-4 md:w-56 md:shrink-0" aria-label="Filters">
        <input name="q" defaultValue={sp.q} placeholder="Title…" className="input" />
        {me && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="mine" value="true" defaultChecked={sp.mine === 'true'} /> Only my services
          </label>
        )}
        <Select
          name="providers"
          label="Platform"
          value={sp.providers}
          options={(providers ?? []).slice(0, 40).map((p) => [String(p.id), p.name])}
        />
        <Select name="lang" label="Language" value={sp.lang} options={Object.entries(LANGS)} />
        <Select name="genre" label="Genre" value={sp.genre} options={(genres ?? []).map((g) => [String(g.id), g.name])} />
        <Select
          name="type"
          label="Type"
          value={sp.type}
          options={[
            ['MOVIE', 'Movies'],
            ['SERIES', 'Series'],
          ]}
        />
        <Select
          name="sort"
          label="Sort"
          value={sp.sort}
          options={[
            ['popular', 'Popular'],
            ['rating', 'Top rated'],
            ['newest', 'Newest'],
          ]}
          all="Popular"
        />
        <div className="flex gap-2">
          <button className="btn-primary flex-1">Apply</button>
          <Link href="/search" className="btn-ghost">
            Reset
          </Link>
        </div>
      </form>
      <section className="flex-1">
        {!res ? (
          <p className="text-muted">Search is unavailable right now.</p>
        ) : (
          <>
            <p className="mb-4 text-sm text-muted">
              {res.meta.total} results{sp.q && <> for “{sp.q}”</>}
            </p>
            {res.data.length ? <Grid items={res.data} /> : <p className="text-muted">Nothing matches. Try removing a filter.</p>}
            <div className="mt-8 flex justify-center gap-3">
              {page > 1 && (
                <Link className="btn-ghost" href={pageLink(page - 1)}>
                  ← Prev
                </Link>
              )}
              {page * res.meta.limit < res.meta.total && (
                <Link className="btn-ghost" href={pageLink(page + 1)}>
                  Next →
                </Link>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function Select({
  name,
  label,
  value,
  options,
  all = 'All',
}: {
  name: string;
  label: string;
  value?: string;
  options: string[][];
  all?: string;
}) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-muted">{label}</span>
      <select name={name} defaultValue={value ?? ''} className="input">
        <option value="">{all}</option>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}
