import { Globe, Mail } from 'lucide-react';
import { FlipAvatar } from './FlipAvatar';
import { GitHubStars } from './GitHubStars';
import { type TeamMember, TeamFlipCard } from './TeamFlipCard';

/**
 * Developer credit for the footer. Social links: fill in a URL to show its icon; empty ones are hidden.
 */
export const DEVELOPER = {
  name: 'Priyanshu Gupta',
  role: 'Lead developer',
  github: 'Priyanshu-Gupta-9165',
  photo: 'https://github.com/Priyanshu-Gupta-9165.png?size=160',
  team: { name: 'Python Tech Squad', url: 'https://github.com/Python-Tech-Squad' },
  socials: {
    linkedin: 'https://www.linkedin.com/in/priyanshu-gupta-dev',
    youtube: 'https://www.youtube.com/@Code2Tech_404',
    github: 'https://github.com/Priyanshu-Gupta-9165',
    x: '',
    instagram: '',
    website: '',
    email: '', // e.g. 'mailto:you@example.com'
  },
};

/** The other team members, shown under the admin on the front of the footer card. */
export const TEAM: TeamMember[] = [
  { name: 'Renial David Louis', github: 'renial2004' },
  { name: 'Ashwini Konkeri', github: 'ash009-kon' },
  { name: 'Abhay Sharma', github: 'Abhay-Coffin' },
  { name: 'Pradnya Waghmode', github: 'waghmodepradnya' },
];

const REPO = { slug: 'Python-Tech-Squad/StreamSphere', url: 'https://github.com/Python-Tech-Squad/StreamSphere' };

/** Live star count for the repo, cached for an hour; null if GitHub can't be reached or rate-limits us. */
async function repoStars(): Promise<number | null> {
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO.slug}`, {
      headers: { Accept: 'application/vnd.github+json' },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(4000),
    });
    if (!r.ok) return null;
    const j = (await r.json()) as { stargazers_count?: number };
    return typeof j.stargazers_count === 'number' ? j.stargazers_count : null;
  } catch {
    return null;
  }
}

type Brand = keyof typeof DEVELOPER.socials;

// Brand marks from Simple Icons (CC0), drawn at 24x24.
function BrandIcon({ brand }: { brand: Brand }) {
  const common = { viewBox: '0 0 24 24', className: 'size-[22px]', 'aria-hidden': true } as const;
  switch (brand) {
    case 'github':
      return (
        <svg {...common} fill="currentColor">
          <path d="M12 .3a12 12 0 0 0-3.8 23.38c.6.12.82-.26.82-.57l-.01-2.04c-3.34.72-4.04-1.61-4.04-1.61-.55-1.39-1.34-1.76-1.34-1.76-1.09-.74.08-.73.08-.73 1.2.08 1.84 1.24 1.84 1.24 1.07 1.83 2.81 1.3 3.5 1 .1-.78.42-1.31.76-1.61-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.14-.3-.54-1.52.1-3.18 0 0 1-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.28-1.55 3.29-1.23 3.29-1.23.64 1.66.24 2.88.12 3.18a4.65 4.65 0 0 1 1.23 3.22c0 4.61-2.8 5.63-5.48 5.92.42.36.81 1.1.81 2.22l-.01 3.29c0 .32.21.69.82.57A12 12 0 0 0 12 .3" />
        </svg>
      );
    case 'linkedin':
      return (
        <svg {...common} fill="currentColor">
          <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zm1.78 13.02H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z" />
        </svg>
      );
    case 'x':
      return (
        <svg {...common} fill="currentColor">
          <path d="M18.9 1.15h3.68l-8.04 9.19L24 22.85h-7.4l-5.8-7.59-6.64 7.59H.47l8.6-9.83L0 1.15h7.59l5.24 6.93zM17.61 20.64h2.04L6.49 3.24H4.3z" />
        </svg>
      );
    case 'instagram':
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth="2.2">
          <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
          <circle cx="12" cy="12" r="4.3" />
          <circle cx="17.6" cy="6.4" r="0.6" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'youtube':
      return (
        <svg {...common} fill="currentColor">
          <path d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.55 12 3.55 12 3.55s-7.5 0-9.38.5A3.02 3.02 0 0 0 .5 6.19C0 8.07 0 12 0 12s0 3.93.5 5.81a3.02 3.02 0 0 0 2.12 2.14c1.87.5 9.38.5 9.38.5s7.5 0 9.38-.5a3.02 3.02 0 0 0 2.12-2.14C24 15.93 24 12 24 12s0-3.93-.5-5.81zM9.55 15.57V8.43L15.82 12l-6.27 3.57z" />
        </svg>
      );
    case 'website':
      return <Globe className="size-[18px]" aria-hidden />;
    case 'email':
      return <Mail className="size-[18px]" aria-hidden />;
  }
}

const LABEL: Record<Brand, string> = {
  github: 'GitHub',
  linkedin: 'LinkedIn',
  youtube: 'YouTube',
  x: 'X (Twitter)',
  instagram: 'Instagram',
  website: 'Website',
  email: 'Email',
};

export async function DeveloperCard() {
  const links = (Object.entries(DEVELOPER.socials) as [Brand, string][]).filter(([, href]) => href);
  const stars = await repoStars();
  const back = (
    <>
      <p className="text-[11px] font-semibold tracking-[0.16em] text-white/60 uppercase">Designed &amp; developed by</p>
      <div className="mt-5">
        <FlipAvatar photo={DEVELOPER.photo} name={DEVELOPER.name} />
      </div>
      <p className="mt-4 text-xl font-extrabold tracking-[-0.03em]">{DEVELOPER.name}</p>
      <p className="mt-1 text-sm text-white/60">
        {DEVELOPER.role} ·{' '}
        <a
          href={DEVELOPER.team.url}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-white/85 underline-offset-4 transition-colors duration-150 ease-out hover:text-[#7fff00] hover:underline"
        >
          {DEVELOPER.team.name}
        </a>
      </p>

      <div className="mt-5">
        <GitHubStars count={stars} href={REPO.url} />
      </div>

      {links.length > 0 && (
        <ul className="mt-6 flex flex-wrap justify-center gap-4 border-t border-white/10 pt-6">
          {links.map(([brand, href]) => (
            <li key={brand}>
              <a
                href={href}
                target={brand === 'email' ? undefined : '_blank'}
                rel="noopener noreferrer"
                aria-label={`${DEVELOPER.name} on ${LABEL[brand]}`}
                title={LABEL[brand]}
                className="grid size-9 place-items-center text-white/80 transition-[color,transform] duration-150 ease-out hover:-translate-y-0.5 hover:text-[#7fff00] active:scale-[0.92]"
              >
                <BrandIcon brand={brand} />
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
  return <TeamFlipCard team={DEVELOPER.team.name} admin={{ name: DEVELOPER.name, github: DEVELOPER.github }} members={TEAM} back={back} />;
}
