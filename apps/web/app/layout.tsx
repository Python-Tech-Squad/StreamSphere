import type { Metadata } from 'next';
import { Manrope } from 'next/font/google';
import { Toaster } from 'sonner';
import './globals.css';
import { Header } from '@/components/Header';
import { SmoothScroll } from '@/components/SmoothScroll';
import { FirebaseAnalytics } from '@/components/FirebaseAnalytics';

const manrope = Manrope({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], variable: '--font-manrope' });

export const metadata: Metadata = {
  title: 'StreamSphere — find where to watch',
  description: 'Search every OTT platform in one place.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={manrope.variable}>
      <body className="min-h-screen font-sans">
        <SmoothScroll>
          <Header />
          <main className="pb-20">{children}</main>
          <footer className="border-t border-line">
            <div className="shell flex flex-col gap-2 py-8 text-xs font-medium text-muted sm:flex-row sm:justify-between">
              <span className="font-bold text-text">
                Stream<span className="text-primary">Sphere</span>
              </span>
              <span>
                Data from TMDB, JustWatch and TVmaze (CC BY-SA). This product uses the TMDB API but is not endorsed or certified by TMDB.
              </span>
            </div>
          </footer>
        </SmoothScroll>
        <FirebaseAnalytics />
        <Toaster theme="dark" position="bottom-center" toastOptions={{ className: 'font-sans font-semibold !rounded-2xl' }} />
      </body>
    </html>
  );
}
