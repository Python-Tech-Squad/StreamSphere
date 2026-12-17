import { GENRE_MAP, TvmazeClient, isIndiaOtt, langCode, score, showToTitle, stripHtml } from './tvmaze';

const show = (over: any = {}) => ({
  id: 47014,
  name: 'Panchayat',
  language: 'Hindi',
  status: 'Running',
  weight: 95,
  premiered: '2020-04-03',
  averageRuntime: 35,
  rating: { average: 8.9 },
  image: { medium: 'm.jpg', original: 'o.jpg' },
  summary: '<p><b>Panchayat</b> is a comedy &amp; drama.</p>',
  officialSite: 'https://www.primevideo.com/detail/panchayat',
  webChannel: { id: 3, name: 'Prime Video', country: null },
  genres: ['Comedy', 'Drama', 'Legal'],
  _embedded: { images: [{ type: 'poster' }, { type: 'background', main: true, resolutions: { original: { url: 'bg.jpg' } } }] },
  ...over,
});

describe('tvmaze helpers', () => {
  it('strips HTML and decodes entities', () => {
    expect(stripHtml('<p><b>A</b> &amp; B&#39;s&nbsp; show</p>')).toBe("A & B's show");
    expect(stripHtml('')).toBeNull();
    expect(stripHtml(null)).toBeNull();
  });

  it('maps language names to ISO codes', () => {
    expect(langCode('Hindi')).toBe('hi');
    expect(langCode('Malayalam')).toBe('ml');
    expect(langCode('Swedish')).toBe('sw');
    expect(langCode(null)).toBe('xx');
  });

  it('keeps global or Indian web channels with a poster', () => {
    expect(isIndiaOtt(show())).toBe(true);
    expect(isIndiaOtt(show({ webChannel: { id: 1, name: 'JioHotstar', country: { code: 'IN' } } }))).toBe(true);
    expect(isIndiaOtt(show({ webChannel: { id: 2, name: 'Hulu', country: { code: 'US' } } }))).toBe(false);
    expect(isIndiaOtt(show({ webChannel: null }))).toBe(false);
    expect(isIndiaOtt(show({ image: null }))).toBe(false);
    expect(isIndiaOtt(show({ status: 'In Development' }))).toBe(false);
  });

  it('boosts Indian-language shows in ranking', () => {
    expect(score(show({ weight: 80 }))).toBeGreaterThan(score(show({ weight: 95, language: 'English' })));
  });

  it('maps a show to title fields', () => {
    expect(showToTitle(show())).toMatchObject({
      name: 'Panchayat',
      overview: 'Panchayat is a comedy & drama.',
      language: 'hi',
      runtime: 35,
      rating: 8.9,
      popularity: 95,
      posterUrl: 'm.jpg',
      backdropUrl: 'bg.jpg',
      watchLink: 'https://www.primevideo.com/detail/panchayat',
    });
    expect(showToTitle(show()).releaseDate?.getUTCFullYear()).toBe(2020);
    expect(showToTitle(show({ officialSite: 'javascript:alert(1)' })).watchLink).toBeNull();
  });

  it('maps known genres and ignores the rest', () => {
    expect(GENRE_MAP.Comedy).toEqual([35, 'Comedy']);
    expect(GENRE_MAP.Legal).toBeUndefined();
  });
});

describe('TvmazeClient', () => {
  afterEach(() => jest.restoreAllMocks());

  it('returns null on 404 and retries on 429', async () => {
    jest.spyOn(global, 'setTimeout').mockImplementation(((fn: () => void) => {
      fn();
      return 0 as any;
    }) as any);
    const f = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(new Response('', { status: 404 }))
      .mockResolvedValueOnce(new Response('', { status: 429 }))
      .mockResolvedValueOnce(new Response('[1]', { status: 200 }));
    const c = new TvmazeClient();
    await expect(c.get('/shows?page=999')).resolves.toBeNull();
    await expect(c.get('/shows?page=0')).resolves.toEqual([1]);
    expect(f).toHaveBeenCalledTimes(3);
  });
});
