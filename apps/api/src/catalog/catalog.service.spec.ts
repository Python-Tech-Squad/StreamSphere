import { toCard } from './catalog.service';

const provider = (id: number, priority: number) => ({ id, name: `P${id}`, logoUrl: null, priority });

describe('toCard', () => {
  const base = {
    id: 1,
    tmdbId: 10,
    type: 'MOVIE',
    name: 'Kantara',
    overview: null,
    language: 'kn',
    releaseDate: new Date('2022-09-30'),
    runtime: 148,
    rating: 8.2,
    popularity: 50,
    posterUrl: 'p.jpg',
    backdropUrl: null,
    trailerUrl: null,
    watchLink: null,
    detailsSynced: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as any;

  it('maps year and keeps one entry per provider, ordered by priority', () => {
    const card = toCard({
      ...base,
      availability: [
        { offerType: 'RENT', provider: provider(2, 5) },
        { offerType: 'FLATRATE', provider: provider(1, 1) },
        { offerType: 'BUY', provider: provider(2, 5) },
      ],
    });
    expect(card.year).toBe(2022);
    expect(card.providers.map((p) => p.id)).toEqual([1, 2]);
    expect(card.providers[1].offerType).toBe('RENT');
  });

  it('handles missing release date and no availability', () => {
    const card = toCard({ ...base, releaseDate: null, availability: [] });
    expect(card.year).toBeNull();
    expect(card.providers).toEqual([]);
  });
});
