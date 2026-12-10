'use client';
import { useRouter } from 'next/navigation';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/client';

const STATUS = [
  ['WANT', 'Want to watch'],
  ['WATCHING', 'Watching'],
  ['WATCHED', 'Watched'],
];

export function WatchlistItemActions({ titleId, status, name }: { titleId: number; status: string; name: string }) {
  const router = useRouter();
  const act = async (init: RequestInit, msg: string) => {
    try {
      await apiFetch(`/watchlist/${titleId}`, init);
      toast.success(msg);
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  return (
    <div className="flex items-center gap-2">
      <select
        aria-label="Status"
        value={status}
        className="chip cursor-pointer"
        onChange={(e) =>
          act(
            { method: 'PATCH', body: JSON.stringify({ status: e.target.value }) },
            `Moved ${name} to ${STATUS.find((s) => s[0] === e.target.value)?.[1]}`,
          )
        }
      >
        {STATUS.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      <button
        className="grid size-10 place-items-center rounded-full text-muted transition hover:bg-red-500/15 hover:text-red-400"
        onClick={() => act({ method: 'DELETE' }, `Removed ${name}`)}
        aria-label={`Remove ${name}`}
      >
        <Trash2 className="size-[18px]" />
      </button>
    </div>
  );
}
