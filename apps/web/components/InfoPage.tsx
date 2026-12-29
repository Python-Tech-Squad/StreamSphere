import Link from 'next/link';
import { Check } from 'lucide-react';
import { InfoFigure } from './InfoFigure';
import { ParticleTitle } from './ParticleTitle';

export const REPO = 'https://github.com/Python-Tech-Squad/StreamSphere';

interface Props {
  title: [string, string];
  intro: string;
  updated?: string;
  figure: React.ComponentProps<typeof InfoFigure>;
  /** The page in a few plain sentences, for people who will not read all of it. */
  short?: string[];
  children: React.ReactNode;
}

/** FAQ, Terms and Privacy: particle title and figure, the short version, then one row per section. */
export function InfoPage({ title, intro, updated, figure, short, children }: Props) {
  return (
    <article>
      <header className="flex items-center justify-between gap-10 pt-12 pb-14 sm:pt-16">
        <div>
          <ParticleTitle lines={title} />
          <p className="rise-in mt-7 max-w-xl text-lg leading-relaxed text-[#c9c9d1] sm:text-xl">{intro}</p>
          {updated && <p className="rise-in mt-3 text-[15px] text-muted">Last updated {updated}</p>}
        </div>
        <InfoFigure {...figure} />
      </header>

      {short && (
        <section aria-labelledby="in-short" className="rise-in mb-6 rounded-[2rem] bg-surface-2 p-6 sm:p-9">
          <h2 id="in-short" className="text-xl font-bold">
            In short
          </h2>
          <ul className="mt-5 grid gap-x-10 gap-y-4 md:grid-cols-3">
            {short.map((s) => (
              <li key={s} className="flex gap-3 text-[17px] leading-relaxed">
                <Check className="mt-1 size-5 shrink-0 text-primary-text" strokeWidth={3} aria-hidden />
                {s}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="rise-in divide-y divide-line">{children}</div>
    </article>
  );
}

/** Heading on the left, text on the right; the heading stays beside its text while a long section scrolls. */
export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-x-16 gap-y-5 py-12 lg:grid-cols-[20rem_minmax(0,46rem)] lg:py-16">
      <h2 className="text-2xl leading-snug font-bold text-balance lg:sticky lg:top-28 lg:self-start lg:text-[1.75rem]">{title}</h2>
      <div className="space-y-5 text-[17px] leading-[1.75] text-[#c9c9d1] sm:text-lg sm:leading-[1.75] [&_strong]:font-bold [&_strong]:text-text [&_ul]:list-disc [&_ul]:space-y-4 [&_ul]:pl-5 [&_ul]:marker:text-primary">
        {children}
      </div>
    </section>
  );
}

export function Question({ q, children }: { q: string; children: React.ReactNode }) {
  return (
    <details className="faq group border-b border-line first:-mt-5 last:border-0">
      <summary className="flex list-none items-center justify-between gap-6 py-5 text-lg leading-snug font-semibold text-text transition-colors duration-200 hover:text-primary-text sm:text-xl [&::-webkit-details-marker]:hidden">
        {q}
        <svg
          viewBox="0 0 16 16"
          aria-hidden
          className="size-4 shrink-0 stroke-current stroke-2 text-primary-text transition-transform duration-300 ease-out group-open:rotate-45"
        >
          <path d="M8 1v14M1 8h14" strokeLinecap="round" />
        </svg>
      </summary>
      <p className="max-w-[42rem] pb-6">{children}</p>
    </details>
  );
}

export function A({ href, children }: { href: string; children: React.ReactNode }) {
  const cls =
    'font-semibold text-text underline decoration-primary/60 decoration-2 underline-offset-4 transition-colors hover:text-primary-text';
  return href.startsWith('/') ? (
    <Link href={href} className={cls}>
      {children}
    </Link>
  ) : (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
      {children}
    </a>
  );
}
