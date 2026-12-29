import { Children, isValidElement } from 'react';
import Link from 'next/link';
import { Contents } from './InfoNav';
import { InfoFigure } from './InfoFigure';

export const REPO = 'https://github.com/Python-Tech-Squad/StreamSphere';

const slug = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-');

interface Props {
  title: string;
  intro: string;
  updated?: string;
  figure: React.ComponentProps<typeof InfoFigure>;
  /** The page in a few plain sentences, for people who will not read all of it. */
  short?: string[];
  /** `Section` elements; their titles make the list of contents. */
  children: React.ReactNode;
}

/** FAQ, Terms and Privacy: title and figure, the short version, then the text beside a list of its sections. */
export function InfoPage({ title, intro, updated, figure, short, children }: Props) {
  const sections = Children.toArray(children)
    .filter(isValidElement<{ title: string }>)
    .map((s) => ({ id: slug(s.props.title), title: s.props.title }));
  return (
    <article>
      <header className="flex items-center justify-between gap-10 pt-10 pb-12 md:py-6">
        <div className="max-w-2xl">
          <h1 className="text-5xl leading-[1.02] font-extrabold tracking-[-0.045em] text-balance sm:text-7xl">{title}</h1>
          <p className="mt-5 text-lg leading-relaxed font-medium text-muted sm:text-xl">{intro}</p>
          {updated && <p className="mt-3 text-sm font-semibold text-muted">Last updated {updated}</p>}
        </div>
        <InfoFigure {...figure} />
      </header>

      {short && (
        <section aria-label="The short version" className="border-y border-line py-8 md:py-10">
          <ul className="grid gap-x-12 gap-y-5 md:grid-cols-3">
            {short.map((s) => (
              <li key={s} className="text-xl leading-snug font-bold tracking-tight text-balance">
                {s}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-x-16 pt-14 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <Contents items={sections} />
        <div className="max-w-[44rem] space-y-16">{children}</div>
      </div>
    </article>
  );
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section
      id={slug(title)}
      className="scroll-mt-28 space-y-4 text-[17px] leading-[1.7] text-muted [&_li]:pl-1 [&_strong]:font-bold [&_strong]:text-text [&_ul]:list-disc [&_ul]:space-y-3 [&_ul]:pl-5 [&_ul]:marker:text-primary"
    >
      <h2 className="text-2xl leading-tight font-extrabold tracking-tight text-text sm:text-3xl">{title}</h2>
      {children}
    </section>
  );
}

export function Question({ q, children }: { q: string; children: React.ReactNode }) {
  return (
    <details className="faq group border-b border-line">
      <summary className="flex list-none items-center justify-between gap-6 py-5 text-lg leading-snug font-bold tracking-tight text-text transition-colors duration-200 hover:text-primary-text [&::-webkit-details-marker]:hidden">
        {q}
        <svg
          viewBox="0 0 16 16"
          aria-hidden
          className="size-4 shrink-0 stroke-current stroke-2 text-primary-text transition-transform duration-300 ease-out group-open:rotate-45"
        >
          <path d="M8 1v14M1 8h14" strokeLinecap="round" />
        </svg>
      </summary>
      <p className="max-w-[40rem] pb-6">{children}</p>
    </details>
  );
}

export function A({ href, children }: { href: string; children: React.ReactNode }) {
  const cls =
    'font-bold text-text underline decoration-primary/60 decoration-2 underline-offset-4 transition-colors hover:text-primary-text';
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
