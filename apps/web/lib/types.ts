export interface ProviderLite {
  id: number;
  name: string;
  logoUrl: string | null;
  offerType?: string;
  owned?: boolean;
}
export interface TitleCard {
  id: number;
  name: string;
  type: 'MOVIE' | 'SERIES';
  year: number | null;
  rating: number | null;
  posterUrl: string | null;
  backdropUrl?: string | null;
  overview?: string | null;
  language?: string;
  providers: ProviderLite[];
}
export interface Paged<T> {
  data: T[];
  meta: { page: number; limit: number; total: number };
}
export interface Me {
  id: string;
  email: string;
  name: string | null;
  role: 'USER' | 'ADMIN';
  createdAt: string;
  avatarUrl: string | null;
  signIn: { google: boolean; password: boolean };
  preference: { languages: string[]; genreIds: number[] } | null;
  subscriptions: ProviderLite[];
}

export const LANGS: Record<string, string> = {
  hi: 'Hindi',
  en: 'English',
  ta: 'Tamil',
  te: 'Telugu',
  ml: 'Malayalam',
  kn: 'Kannada',
  bn: 'Bengali',
  mr: 'Marathi',
  ko: 'Korean',
  ja: 'Japanese',
  es: 'Spanish',
};
export const OFFER_LABEL: Record<string, string> = {
  FLATRATE: 'Subscription',
  FREE: 'Free',
  ADS: 'Free with ads',
  RENT: 'Rent',
  BUY: 'Buy',
};
