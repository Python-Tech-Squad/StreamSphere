'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Search } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/client';
import { LANGS, type ProviderLite } from '@/lib/types';
import { ServiceTile } from './ServiceTile';

type Sel = { providerIds: number[]; languages: string[]; genreIds: number[] };

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

const ON = 'border-primary/70 bg-primary/10 text-white';
const OFF = 'border-line bg-surface-2 text-white/70 hover:border-white/25 hover:text-white';
const TILE = 'relative border transition-[color,background-color,border-color,transform] duration-200 ease-out active:scale-[0.97]';

function Pill({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`${TILE} min-h-11 rounded-full px-5 py-2 text-sm font-bold ${on ? ON : OFF}`}
    >
      {children}
    </button>
  );
}

function Section({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-line pt-8">
      <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h2>
      <p className="mt-1 font-medium text-muted">{hint}</p>
      <div className="mt-6">{children}</div>
    </section>
  );
}

const FIRST = 20; // the catalog knows over a hundred services; most people have one of the first few

export function Onboarding({
  providers,
  genres,
  initial,
}: {
  providers: ProviderLite[];
  genres: { id: number; name: string }[];
  initial: Sel;
}) {
  const router = useRouter();
  const [sel, setSel] = useState<Sel>(initial);
  const [filter, setFilter] = useState('');
  const [busy, setBusy] = useState(false);
  const [all, setAll] = useState(false);
  const [picked] = useState(() => new Set(initial.providerIds)); // chosen earlier: always in sight
  const term = filter.trim().toLowerCase();
  const matches = providers.filter((p) => p.name.toLowerCase().includes(term));
  const shown = all || term ? matches : matches.filter((p, i) => i < FIRST || picked.has(p.id));

  async function save() {
    setBusy(true);
    try {
      await Promise.all([
        apiFetch('/me/subscriptions', { method: 'PUT', body: JSON.stringify({ providerIds: sel.providerIds }) }),
        apiFetch('/me/preferences', { method: 'PATCH', body: JSON.stringify({ languages: sel.languages, genreIds: sel.genreIds }) }),
      ]);
      toast.success('Saved. Your feed now follows your services.');
      router.push('/');
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="shell max-w-4xl pt-28 pb-40">
      <h1 className="text-4xl font-extrabold tracking-[-0.03em] sm:text-6xl">Make it yours</h1>
      <p className="mt-3 max-w-xl text-lg font-medium text-muted">
        Tell us what you subscribe to and what you like. We&apos;ll put what you can already watch first.
      </p>

      <div className="mt-10 space-y-12">
        <Section title="Your streaming services" hint="Pick every service you pay for.">
          <label className="relative mb-5 block max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="input pl-11"
              placeholder="Filter services"
              aria-label="Filter services"
            />
          </label>
          {shown.length ? (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {shown.map((p) => (
                  <ServiceTile
                    key={p.id}
                    p={p}
                    on={sel.providerIds.includes(p.id)}
                    onClick={() => setSel((s) => ({ ...s, providerIds: toggle(s.providerIds, p.id) }))}
                  />
                ))}
              </div>
              {shown.length < matches.length && (
                <button type="button" onClick={() => setAll(true)} className="btn-ghost mt-5">
                  Show all {providers.length} services
                </button>
              )}
            </>
          ) : (
            <p className="font-medium text-muted">
              {providers.length ? 'No service matches that filter.' : 'No services yet. Run a catalog sync first.'}
            </p>
          )}
        </Section>

        <Section title="Languages you watch" hint="We'll favour these in your feed.">
          <div className="flex flex-wrap gap-2.5">
            {Object.entries(LANGS).map(([code, label]) => (
              <Pill
                key={code}
                on={sel.languages.includes(code)}
                onClick={() => setSel((s) => ({ ...s, languages: toggle(s.languages, code) }))}
              >
                {label}
              </Pill>
            ))}
          </div>
        </Section>

        <Section title="Genres you love" hint="Optional. Helps us pick recommendations.">
          <div className="flex flex-wrap gap-2.5">
            {genres.map((g) => (
              <Pill
                key={g.id}
                on={sel.genreIds.includes(g.id)}
                onClick={() => setSel((s) => ({ ...s, genreIds: toggle(s.genreIds, g.id) }))}
              >
                {g.name}
              </Pill>
            ))}
          </div>
        </Section>
      </div>

      <div className="fixed inset-x-0 bottom-5 z-40 px-4">
        <div className="glass mx-auto flex max-w-2xl items-center gap-4 rounded-full py-2.5 pr-2.5 pl-6 shadow-2xl">
          <p className="flex-1 text-sm font-bold text-muted">
            <span className="text-text">{sel.providerIds.length}</span> services · <span className="text-text">{sel.languages.length}</span>{' '}
            languages · <span className="text-text">{sel.genreIds.length}</span> genres
          </p>
          <button onClick={save} disabled={busy} className="btn-primary px-6">
            {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
