import Link from 'next/link';
import type { Metadata } from 'next';
import { Bookmark, CalendarDays, CheckCircle2, Clapperboard, Mail, PlayCircle, Settings2, Tv } from 'lucide-react';
import { apiGet, requireMe } from '@/lib/api';
import { Row, ProviderLogo, Rating } from '@/components/TitleCard';
import { EmptyState } from '@/components/EmptyState';
import { ServerWaking } from '@/components/ServerWaking';
import { DeleteAccount } from '@/components/DeleteAccount';
import { Avatar } from '@/components/Avatar';
import type { ProviderLite, TitleCard } from '@/lib/types';

export const metadata: Metadata = { title: 'Profile · StreamSphere' };

interface Item {
  status: 'WANT' | 'WATCHING' | 'WATCHED';
  addedAt: string;
  updatedAt: string;
  watchedAt: string | null;
  title: TitleCard & { providers: ProviderLite[] };
}

const month = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' });
const day = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });
const since = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' });

export default async function Profile() {
  const me = await requireMe('/profile');
  const items = me && (await apiGet<Item[]>('/watchlist'));
  if (!me || !items) return <ServerWaking />;

  const watched = items
    .filter((i) => i.status === 'WATCHED')
    .sort((a, b) => +new Date(b.watchedAt ?? b.updatedAt) - +new Date(a.watchedAt ?? a.updatedAt));
  const watching = items.filter((i) => i.status === 'WATCHING');
  const want = items.filter((i) => i.status === 'WANT');

  // Group watch history by month.
  const groups = new Map<string, Item[]>();
  for (const it of watched) {
    const key = month.format(new Date(it.watchedAt ?? it.updatedAt));
    groups.set(key, [...(groups.get(key) ?? []), it]);
  }

  const name = me.name ?? me.email.split('@')[0];
  const stats = [
    { label: 'Watched', value: watched.length, Icon: CheckCircle2, tint: 'text-ok' },
    { label: 'Watching', value: watching.length, Icon: PlayCircle, tint: 'text-gold' },
    { label: 'Want to watch', value: want.length, Icon: Bookmark, tint: 'text-primary-text' },
    { label: 'Services', value: me.subscriptions.length, Icon: Tv, tint: 'text-accent2' },
  ];

  return (
    <div className="pt-24">
      {/* Identity */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-24 left-1/4 h-72 w-[40rem] rounded-full bg-gradient-to-r from-primary/25 to-accent2/20 blur-3xl"
        />
        <div className="shell relative flex flex-col gap-6 py-8 lg:flex-row lg:items-center">
          <Avatar src={me.avatarUrl} name={name} size={96} className="ring-4 ring-primary/40" />
          <div className="min-w-0 flex-1">
            <h1 className="text-4xl break-words font-extrabold tracking-[-0.03em] sm:text-5xl">{name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm font-semibold text-muted">
              <span className="inline-flex items-center gap-1.5">
                <Mail className="size-4" aria-hidden /> {me.email}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-4" aria-hidden /> Member since {since.format(new Date(me.createdAt))}
              </span>
              <span className="rounded-full border border-line px-2.5 py-0.5 text-xs font-bold">
                {[me.signIn.google && 'Google', me.signIn.password && 'Email & password'].filter(Boolean).join(' · ')}
              </span>
            </div>
          </div>
          <div className="flex gap-2">
            <Link href="/onboarding" className="btn-ghost">
              <Settings2 className="size-4" aria-hidden /> My services
            </Link>
            <Link href="/watchlist" className="btn-light">
              <Bookmark className="size-4" aria-hidden /> Watchlist
            </Link>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="shell grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(({ label, value, Icon, tint }) => (
          <div key={label} className="rounded-[1.5rem] border border-line bg-surface p-5">
            <Icon className={`size-5 ${tint}`} aria-hidden />
            <p className="mt-3 text-3xl font-extrabold tabular-nums tracking-tight">{value}</p>
            <p className="text-sm font-bold text-muted">{label}</p>
          </div>
        ))}
      </section>

      {/* Continue watching */}
      {watching.length > 0 && (
        <div className="mt-10">
          <Row
            eyebrow="Pick up where you left off"
            title="Continue watching"
            items={watching.map((i) => i.title)}
            href="/watchlist?status=WATCHING"
          />
        </div>
      )}

      {/* History */}
      <section className="shell mt-12">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold tracking-[0.18em] text-primary-text uppercase">Your history</p>
            <h2 className="text-3xl font-extrabold tracking-tight">Watch history</h2>
          </div>
          {watched.length > 0 && (
            <Link href="/watchlist?status=WATCHED" className="text-sm font-extrabold text-primary-text">
              Manage →
            </Link>
          )}
        </div>

        {!groups.size ? (
          <div className="mt-6">
            <EmptyState figure="drawer" label="An empty filing drawer">
              Nothing watched yet. Open any title and press <b>Mark watched</b> to start your history.{' '}
              <Link href="/search" className="text-primary-text">
                Find something →
              </Link>
            </EmptyState>
          </div>
        ) : (
          <div className="mt-6 space-y-10">
            {[...groups].map(([m, list]) => (
              <div key={m}>
                <h3 className="sticky top-16 z-10 -mx-2 bg-bg/85 px-2 py-2 text-sm font-extrabold tracking-wide text-muted uppercase backdrop-blur">
                  {m} <span className="text-text">· {list.length}</span>
                </h3>
                <ol className="relative mt-3 space-y-3 border-l border-line pl-6">
                  {list.map((it) => (
                    <li key={it.title.id} className="relative">
                      <span aria-hidden className="absolute top-6 -left-[29px] size-2.5 rounded-full bg-primary ring-4 ring-bg" />
                      <Link
                        href={`/title/${it.title.id}`}
                        className="group flex items-center gap-4 rounded-2xl border border-line bg-surface p-3 transition-colors hover:border-white/20 hover:bg-surface-2"
                      >
                        {it.title.posterUrl ? (
                          <img
                            src={it.title.posterUrl}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            className="h-20 w-14 shrink-0 rounded-lg object-cover"
                          />
                        ) : (
                          <span className="grid h-20 w-14 shrink-0 place-items-center rounded-lg bg-surface-3">
                            <Clapperboard className="size-5 text-muted" aria-hidden />
                          </span>
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-lg font-extrabold tracking-tight group-hover:text-primary-text">
                            {it.title.name}
                          </span>
                          <span className="mt-1 flex flex-wrap items-center gap-3 text-sm font-semibold text-muted">
                            <Rating value={it.title.rating} />
                            {it.title.year && <span>{it.title.year}</span>}
                            <span>{it.title.type === 'SERIES' ? 'Series' : 'Movie'}</span>
                            <span className="flex gap-1">
                              {it.title.providers.slice(0, 3).map((p) => (
                                <ProviderLogo key={p.id} p={p} size={20} />
                              ))}
                            </span>
                          </span>
                        </span>
                        <span className="shrink-0 text-right text-sm font-bold text-muted">
                          <CheckCircle2 className="ml-auto mb-1 size-4 text-ok" aria-hidden />
                          {day.format(new Date(it.watchedAt ?? it.updatedAt))}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        )}
      </section>

      {want.length > 0 && (
        <div className="mt-14">
          <Row eyebrow="Saved for later" title="Up next" items={want.map((i) => i.title)} href="/watchlist?status=WANT" />
        </div>
      )}

      <DeleteAccount />
    </div>
  );
}
