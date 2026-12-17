import type { Metadata } from 'next';
import { Lobster_Two, Manrope } from 'next/font/google';
import { Toaster } from 'sonner';
import './globals.css';
import { Header } from '@/components/Header';
import { SmoothScroll } from '@/components/SmoothScroll';
import { FirebaseAnalytics } from '@/components/FirebaseAnalytics';
import { ScrollFx } from '@/components/ScrollFx';
import { Footer } from '@/components/Footer';

const manrope = Manrope({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], variable: '--font-manrope' });
// Logo wordmark only: Lobster Two Bold Italic.
const lobster = Lobster_Two({ subsets: ['latin'], weight: '700', style: 'italic', variable: '--font-lobster' });

export const metadata: Metadata = {
  title: 'StreamSphere — find where to watch',
  description: 'Search every OTT platform in one place.',
};

export const viewport = { themeColor: '#000000' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${manrope.variable} ${lobster.variable}`}>
      <body className="min-h-screen font-sans">
        <SmoothScroll>
          <ScrollFx />
          <Header />
          <main className="pb-20">{children}</main>
          <Footer />
        </SmoothScroll>
        <FirebaseAnalytics />
        <Toaster
          theme="dark"
          position="bottom-center"
          closeButton
          toastOptions={{
            classNames: {
              toast:
                'font-sans font-semibold !rounded-2xl !border-white/10 !bg-surface-2/95 !backdrop-blur-md !shadow-[0_18px_40px_-18px_rgb(0_0_0/0.8)]',
              success: '[&_[data-icon]]:!text-primary',
              error: '[&_[data-icon]]:!text-[#ff6b6b]',
              actionButton: '!bg-primary !text-on-primary !font-bold !rounded-lg',
            },
          }}
        />
      </body>
    </html>
  );
}
