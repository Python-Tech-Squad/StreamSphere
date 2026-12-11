'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Loader2, Search } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/client';
import { LANGS, type ProviderLite } from '@/lib/types';
import { ProviderLogo } from './TitleCard';

type Sel = { providerIds: number[]; languages: string[]; genreIds: number[] };

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

function Pill({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <motion.button
      type="button"
      layout
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      aria-pressed={on}
      className={`relative inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 text-sm font-bold transition-colors duration-200 ${
        on
          ? 'border-primary/70 bg-primary/15 text-primary-text'
          : 'border-line bg-surface-2 text-muted hover:border-white/25 hover:text-text'
      }`}
    >
      <AnimatePresence initial={false}>
        {on && (
          <motion.span initial={{ scale: 0, width: 0 }} animate={{ scale: 1, width: 'auto' }} exit={{ scale: 0, width: 0 }}>
            <Check className="size-4 text-primary-text" aria-hidden />
          </motion.span>
        )}
      </AnimatePresence>
      {children}
    </motion.button>
  );
}

function Section({ step, title, hint, children }: { step: number; title: string; hint: string; children: React.ReactNode }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ type: 'spring', stiffness: 220, damping: 26 }}
      className="rounded-[2rem] border border-line bg-surface/80 p-6 sm:p-8"
    >
      <p className="text-xs font-extrabold tracking-[0.18em] text-primary-text uppercase">Step {step}</p>
      <h2 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h2>
      <p className="mt-1 font-medium text-muted">{hint}</p>
      <div className="mt-6">{children}</div>
    </motion.section>
  );
}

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
  const shown = useMemo(() => providers.filter((p) => p.name.toLowerCase().includes(filter.trim().toLowerCase())), [providers, filter]);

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
      <motion.h1
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-4xl font-extrabold tracking-[-0.03em] sm:text-6xl"
      >
        Make it <span className="bg-gradient-to-r from-primary-text to-accent2 bg-clip-text text-transparent">yours</span>
      </motion.h1>
      <p className="mt-3 max-w-xl text-lg font-medium text-muted">
        Tell us what you subscribe to and what you like. We&apos;ll put what you can already watch first.
      </p>

      <div className="mt-10 space-y-6">
        <Section step={1} title="Your streaming services" hint="Pick every service you pay for.">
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
            <motion.div layout className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {shown.map((p) => {
                const on = sel.providerIds.includes(p.id);
                return (
                  <motion.button
                    key={p.id}
                    type="button"
                    layout
                    whileHover={{ y: -3 }}
                    whileTap={{ scale: 0.96 }}
                    aria-pressed={on}
                    onClick={() => setSel((s) => ({ ...s, providerIds: toggle(s.providerIds, p.id) }))}
                    className={`relative flex min-h-16 items-center gap-3 rounded-2xl border p-3 text-left font-bold transition-colors duration-200 ${
                      on
                        ? 'border-primary/70 bg-primary/15 shadow-[0_10px_30px_-12px_rgb(127_255_0/0.7)]'
                        : 'border-line bg-surface-2 hover:border-white/25'
                    }`}
                  >
                    <ProviderLogo p={p} size={36} />
                    <span className="line-clamp-2 flex-1 text-sm">{p.name}</span>
                    <AnimatePresence>
                      {on && (
                        <motion.span
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          exit={{ scale: 0 }}
                          className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full bg-primary text-on-primary ring-4 ring-bg"
                        >
                          <Check className="size-3.5" aria-hidden />
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </motion.button>
                );
              })}
            </motion.div>
          ) : (
            <p className="font-medium text-muted">
              {providers.length ? 'No service matches that filter.' : 'No services yet. Run a catalog sync first.'}
            </p>
          )}
        </Section>

        <Section step={2} title="Languages you watch" hint="We'll favour these in your feed.">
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

        <Section step={3} title="Genres you love" hint="Optional. Helps us pick recommendations.">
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

      <motion.div
        initial={{ y: 120 }}
        animate={{ y: 0 }}
        transition={{ type: 'spring', stiffness: 200, damping: 24, delay: 0.3 }}
        className="fixed inset-x-0 bottom-5 z-40 px-4"
      >
        <div className="glass mx-auto flex max-w-2xl items-center gap-4 rounded-full py-2.5 pr-2.5 pl-6 shadow-2xl">
          <p className="flex-1 text-sm font-bold text-muted">
            <span className="text-text">{sel.providerIds.length}</span> services · <span className="text-text">{sel.languages.length}</span>{' '}
            languages · <span className="text-text">{sel.genreIds.length}</span> genres
          </p>
          <motion.button whileTap={{ scale: 0.96 }} onClick={save} disabled={busy} className="btn-primary px-6">
            {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
            Save
          </motion.button>
        </div>
      </motion.div>
    </div>
  );
}
