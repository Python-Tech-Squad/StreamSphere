import Link from 'next/link';
import type { Metadata } from 'next';
import { ShieldAlert } from 'lucide-react';
import { apiGet, requireMe } from '@/lib/api';
import { AdminPanel, type SyncLog } from '@/components/AdminPanel';
import { ServerWaking } from '@/components/ServerWaking';

export const metadata: Metadata = { title: 'Admin · StreamSphere' };

export default async function Page() {
  const me = await requireMe('/admin');
  if (!me) return <ServerWaking />;
  if (me.role !== 'ADMIN') {
    return (
      <div className="shell flex min-h-[70vh] flex-col items-center justify-center gap-4 pt-24 text-center">
        <ShieldAlert className="size-12 text-primary-text" aria-hidden />
        <h1 className="text-3xl font-extrabold tracking-tight">Admins only</h1>
        <p className="max-w-md font-medium text-muted">Your account doesn&apos;t have access to this page.</p>
        <Link href="/" className="btn-light">
          Back home
        </Link>
      </div>
    );
  }
  const [stats, logs] = await Promise.all([
    apiGet<{ titles: number; providers: number; users: number; syncRunning: boolean }>('/admin/stats'),
    apiGet<SyncLog[]>('/admin/sync-logs'),
  ]);
  if (!stats || !logs) return <ServerWaking />;
  return <AdminPanel stats={stats} logs={logs} />;
}
