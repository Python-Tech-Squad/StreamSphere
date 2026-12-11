'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { CheckCircle2, CircleAlert, Clapperboard, Loader2, RefreshCw, Tv, Users } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/client';

export interface SyncLog {
  id: number;
  job: string;
  status: 'RUNNING' | 'SUCCESS' | 'FAILED';
  items: number | null;
  error: string | null;
  startedAt: string;
  finishedAt: string | null;
}

const fmt = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

export function AdminPanel({
  stats,
  logs,
}: {
  stats: { titles: number; providers: number; users: number; syncRunning: boolean };
  logs: SyncLog[];
}) {
  const router = useRouter();
  const [starting, setStarting] = useState(false);
  const running = stats.syncRunning || logs.some((l) => l.status === 'RUNNING');

  // While a sync runs, refresh the server data every few seconds.
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => router.refresh(), 4000);
    return () => clearInterval(t);
  }, [running, router]);

  async function start() {
    setStarting(true);
    try {
      const r = await apiFetch<{ started: boolean; message?: string }>('/admin/sync', { method: 'POST' });
      if (r.started) toast.success('Catalog sync started');
      else toast(r.message ?? 'Sync already running');
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setStarting(false);
    }
  }

  const cards = [
    { label: 'Titles', value: stats.titles, Icon: Clapperboard },
    { label: 'Services', value: stats.providers, Icon: Tv },
    { label: 'Users', value: stats.users, Icon: Users },
  ];

  return (
    <div className="shell pt-28 pb-20">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold tracking-[0.18em] text-primary-text uppercase">Admin</p>
          <h1 className="text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl">Catalog control</h1>
        </div>
        <motion.button whileTap={{ scale: 0.96 }} onClick={start} disabled={starting || running} className="btn-primary px-6 py-3">
          {starting || running ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <RefreshCw className="size-5" aria-hidden />}
          {running ? 'Sync running…' : 'Run catalog sync'}
        </motion.button>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {cards.map(({ label, value, Icon }, i) => (
          <motion.div
            key={label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.07, type: 'spring', stiffness: 240, damping: 24 }}
            className="relative overflow-hidden rounded-[1.75rem] border border-line bg-surface p-6"
          >
            <div className="absolute -top-10 -right-10 size-32 rounded-full bg-primary/15 blur-2xl" aria-hidden />
            <Icon className="size-6 text-primary-text" aria-hidden />
            <p className="mt-4 text-4xl font-extrabold tabular-nums tracking-tight">{value.toLocaleString('en-IN')}</p>
            <p className="font-bold text-muted">{label}</p>
          </motion.div>
        ))}
      </div>

      <h2 className="mt-12 text-2xl font-extrabold tracking-tight">Sync history</h2>
      <div className="mt-4 overflow-hidden rounded-[1.75rem] border border-line">
        {logs.length ? (
          <ul className="divide-y divide-line">
            {logs.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-x-6 gap-y-1 bg-surface px-5 py-4">
                <span
                  className={`inline-flex items-center gap-1.5 text-sm font-extrabold ${
                    l.status === 'SUCCESS' ? 'text-ok' : l.status === 'FAILED' ? 'text-primary-text' : 'text-gold'
                  }`}
                >
                  {l.status === 'SUCCESS' ? (
                    <CheckCircle2 className="size-4" aria-hidden />
                  ) : l.status === 'FAILED' ? (
                    <CircleAlert className="size-4" aria-hidden />
                  ) : (
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                  )}
                  {l.status}
                </span>
                <span className="font-bold">{l.job}</span>
                <span className="font-medium text-muted">{fmt.format(new Date(l.startedAt))}</span>
                <span className="ml-auto font-bold tabular-nums">{l.items != null ? `${l.items} titles` : '—'}</span>
                {l.error && <p className="w-full truncate text-sm font-medium text-primary-text">{l.error}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="bg-surface px-5 py-8 text-center font-medium text-muted">No syncs yet.</p>
        )}
      </div>
    </div>
  );
}
