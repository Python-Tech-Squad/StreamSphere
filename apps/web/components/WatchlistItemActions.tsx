'use client';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/client';

export function WatchlistItemActions({ titleId, status }: { titleId: number; status: string }) {
  const router = useRouter();
  const act = async (init: RequestInit) => {
    await apiFetch(`/watchlist/${titleId}`, init);
    router.refresh();
  };
  return (
    <div className="flex gap-2">
      <select
        aria-label="Status"
        value={status}
        className="input w-auto py-1 text-sm"
        onChange={(e) => act({ method: 'PATCH', body: JSON.stringify({ status: e.target.value }) })}
      >
        <option value="WANT">Want to watch</option>
        <option value="WATCHING">Watching</option>
        <option value="WATCHED">Watched</option>
      </select>
      <button className="btn-ghost px-3 py-1 text-sm" onClick={() => act({ method: 'DELETE' })} aria-label="Remove">
        Remove
      </button>
    </div>
  );
}
