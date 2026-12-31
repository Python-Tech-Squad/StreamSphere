import type { Metadata } from 'next';
import Form from 'next/form';
import Link from 'next/link';
import { ChevronDown, SlidersHorizontal, X } from 'lucide-react';
import { apiGet, apiGetStatus, getMe, isDown } from '@/lib/api';
import { Grid } from '@/components/TitleCard';
import { SearchBox } from '@/components/SearchBox';
import { FormPending, LinkPending } from '@/components/Pending';
import { Segmented } from '@/components/Segmented';
import { EmptyState } from '@/components/EmptyState';
import { ServerWaking } from '@/components/ServerWaking';
import { LANGS, type Paged, type ProviderLite, type TitleCard } from '@/lib/types';

type SP = Record<string, string | undefined>;

const FIRST_YEAR = 1950; // oldest release year offered in the filter

export const metadata: Metadata = {
  title: 'Browse movies and series · StreamSphere',
  description: 'Filter movies and series by streaming app, language, genre and year, and see where to watch them in India.',
};

export default async function Search({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const qs = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][]);
  const [{ data: res, status }, providers, genres, me] = await Promise.all([
    apiGetStatus<Paged<TitleCard>>(`/search?${qs}`),
    apiGet<ProviderLite[]>('/providers'),
    apiGet<{ id: number; name: string }[]>('/genres'),
    getMe(),
  ]);
  if (isDown(status)) return <ServerWaking />;
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: thisYear - FIRST_YEAR + 1 }, (_, i) => String(thisYear - i));
  const link = (patch: SP) => {
    const n = new URLSearchParams(qs);
    n.delete('page');
    for (const [k, v] of Object.entries(patch)) {
      if (v) n.set(k, v);
      else n.delete(k);
    }
    return n.size ? `/search?${n}` : '/search';
  };
  const active = Object.entries(sp).filter(([k, v]) => v && !['q', 'page', 'sort', 'type'].includes(k));
  const label = (k: string, v: string) =>
    k === 'lang'
      ? (LANGS[v] ?? v)
      : k === 'genre'
        ? (genres?.find((g) => String(g.id) === v)?.name ?? v)
        : k === 'providers'
          ? (providers?.find((p) => String(p.id) === v)?.name ?? v)
          : k === 'mine'
            ? 'My services'
            : v;

  return (
    <div className="shell pt-24">
      <h1 className="text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl">{sp.q ? <>Results for “{sp.q}”</> : 'Browse'}</h1>
      {/* The header has no room for a text field on phones. */}
      <SearchBox key={sp.q} initial={sp.q} className="mt-5 sm:hidden" />

      <Form action="/search" key={`${qs}`} className="mt-6 flex flex-wrap items-center gap-3" aria-label="Filters">
        {sp.q && <input type="hidden" name="q" value={sp.q} />}
        {sp.type && <input type="hidden" name="type" value={sp.type} />}
        {sp.sort && <input type="hidden" name="sort" value={sp.sort} />}
        <SlidersHorizontal className="size-5 text-muted" aria-hidden />
        <Select
          name="providers"
          label="Platform"
          value={sp.providers}
          options={(providers ?? []).slice(0, 40).map((p) => [String(p.id), p.name])}
        />
        <Select name="lang" label="Language" value={sp.lang} options={Object.entries(LANGS)} />
        <Select name="genre" label="Genre" value={sp.genre} options={(genres ?? []).map((g) => [String(g.id), g.name])} />
        <Select name="year" label="Year" value={sp.year} options={years.map((y) => [y, y])} />
        {me && (
          <label className="chip cursor-pointer has-[:checked]:chip-on">
            <input type="checkbox" name="mine" value="true" defaultChecked={sp.mine === 'true'} className="accent-primary" /> My services
          </label>
        )}
        <button className="btn-primary py-2">Apply</button>
        <FormPending />
      </Form>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          id="type"
          items={[
            { href: link({ type: undefined }), label: 'All', active: !sp.type },
            { href: link({ type: 'MOVIE' }), label: 'Movies', active: sp.type === 'MOVIE' },
            { href: link({ type: 'SERIES' }), label: 'Series', active: sp.type === 'SERIES' },
          ]}
        />
        <Segmented
          id="sort"
          items={[
            { href: link({ sort: undefined }), label: 'Popular', active: !sp.sort || sp.sort === 'popular' },
            { href: link({ sort: 'rating' }), label: 'Top rated', active: sp.sort === 'rating' },
            { href: link({ sort: 'newest' }), label: 'Newest', active: sp.sort === 'newest' },
          ]}
        />
      </div>

      {active.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {active.map(([k, v]) => (
            <Link key={k} href={link({ [k]: undefined })} className="chip chip-on">
              {label(k, v!)} <X className="size-3.5" /> <LinkPending />
            </Link>
          ))}
          <Link href={sp.q ? `/search?q=${encodeURIComponent(sp.q)}` : '/search'} className="chip">
            Clear all <LinkPending />
          </Link>
        </div>
      )}

      <section className="results mt-8">
        {!res ? (
          <EmptyState figure="plug" label="A plug that stops short of its socket">
            Search is unavailable right now.
          </EmptyState>
        ) : (
          <>
            <p className="mb-5 text-sm font-bold text-muted">{res.meta.total.toLocaleString('en-IN')} titles</p>
            {res.data.length ? (
              <Grid items={res.data} />
            ) : (
              <EmptyState figure="loupe" label="A magnifying loupe over a blank sheet">
                Nothing matches. Try removing a filter.
              </EmptyState>
            )}
            <div className="mt-10 flex justify-center gap-3">
              {page > 1 && (
                <Link className="btn-ghost" href={link({ page: page > 2 ? String(page - 1) : undefined })}>
                  ← Previous <LinkPending />
                </Link>
              )}
              {page * res.meta.limit < res.meta.total && (
                <Link className="btn-light" href={link({ page: String(page + 1) })}>
                  Next page → <LinkPending />
                </Link>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function Select({ name, label, value, options }: { name: string; label: string; value?: string; options: string[][] }) {
  return (
    <span className="relative inline-flex">
      <select name={name} defaultValue={value ?? ''} aria-label={label} className="chip cursor-pointer appearance-none pr-9">
        <option value="">{label}</option>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
    </span>
  );
}
