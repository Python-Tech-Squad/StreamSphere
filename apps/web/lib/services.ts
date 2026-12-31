import { logoFile } from '@/components/Wordmark';
import type { ProviderLite } from './types';

/** One service as people know it, with every catalog entry that belongs to it. */
export type Service = { key: string; p: ProviderLite; names: string; all: number[]; watch: number[] };

/** "Crunchyroll Amazon Channel", "Amazon Prime Video with Ads", "Apple TV Store": the service, sold in another way. */
const VARIANT = /\s+((amazon|apple tv) channel|(free )?with ads|kids|store)$/i;

/**
 * The catalog lists one service several times; people should see it once. `watch` holds the entries to save when it is
 * picked. A store (Apple TV Store, Amazon Video) is left out, because renting and buying cost extra, unless the store is all there is.
 */
export function groupServices(providers: ProviderLite[]): Service[] {
  const groups = new Map<string, ProviderLite[]>();
  for (const p of providers) {
    const base = p.name.trim().replace(VARIANT, '');
    const key = logoFile(base) ?? base.toLowerCase().replace(/[^\p{L}\p{N}+]/gu, '');
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  return [...groups].map(([key, list]) => {
    const main = list.find((p) => !VARIANT.test(p.name.trim()) && !/^jiocinema$/i.test(p.name)) ?? list[0]; // JioCinema is JioHotstar now
    const subscription = list.filter((p) => !/ store$|^amazon video$/i.test(p.name.trim()));
    return {
      key,
      p: { ...main, name: main.name.trim().replace(VARIANT, '') },
      names: list.map((p) => p.name.toLowerCase()).join('\n'),
      all: list.map((p) => p.id),
      watch: (subscription.length ? subscription : list).map((p) => p.id),
    };
  });
}
