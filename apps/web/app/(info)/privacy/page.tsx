import type { Metadata } from 'next';
import { CookieSettings } from '@/components/CookieConsent';
import { A, InfoPage, REPO, Section } from '@/components/InfoPage';

export const metadata: Metadata = { title: 'Privacy Policy · StreamSphere' };

export default function Privacy() {
  return (
    <InfoPage
      title={['Privacy', 'Policy']}
      intro="What we store, why we store it, and how to remove it."
      updated="31 December 2026"
      figure={{ figure: 'padlock', label: 'A padlock' }}
      short={[
        'We show no ads and we do not sell your data.',
        'Your email and watchlist are never shown to other people.',
        'You can delete your account and its data from your profile.',
      ]}
    >
      <Section title="Without an account">
        <p>You can search and browse without signing in. We do not save your searches to a profile.</p>
      </Section>
      <Section title="With an account">
        <ul>
          <li>
            <strong>Sign-in details:</strong> your email, your name if you give one, and your password in hashed form, so nobody can read
            it. With Google sign-in we get your name, email, profile picture and a Google account ID instead of a password.
          </li>
          <li>
            <strong>Your choices:</strong> your streaming services, languages, genres, watchlist and watch history. They are used to show
            what you can already watch.
          </li>
          <li>
            <strong>Your review, if you write one.</strong> Your first name, rating, text and date are public. Your email is never shown.
          </li>
        </ul>
      </Section>
      <Section title="Cookies and analytics">
        <ul>
          <li>
            <strong>ss_token</strong> keeps you signed in for up to 7 days.
          </li>
          <li>
            <strong>Google Analytics for Firebase</strong> runs only if you accept it. It then sets its own cookies and tells us how the
            site is used, such as pages viewed, device type and approximate location.
          </li>
          <li>
            <strong>Your cookie choice</strong> is saved in your browser, so we do not ask on every visit.
          </li>
          <li>
            <strong>Tonight picks</strong> made without an account stay in your browser until you sign in or clear your browser data.
          </li>
        </ul>
        <CookieSettings />
      </Section>
      <Section title="Services that handle data for us">
        <ul>
          <li>
            Vercel hosts the website, Render hosts the API and Neon hosts the database. They can process technical data such as your IP
            address.
          </li>
          <li>Google provides sign-in, and analytics if you accept it.</li>
          <li>
            Trailers play in YouTube&apos;s player. It loads only when you press Trailer; YouTube (Google) can then see your IP address and
            may store data in your browser, under its own privacy policy.
          </li>
          <li>
            Some images load from the servers of our data sources, which can then see your IP address. The words you search for can be sent
            to TVmaze, OMDb and TMDB to find titles, without your name or email.
          </li>
        </ul>
        <p>These services can store data outside India.</p>
      </Section>
      <Section title="Deleting your data">
        <p>
          Open your <A href="/profile">profile</A> and choose <strong>Delete my account</strong>. This removes your account, choices,
          watchlist, history and review from our database at once. Backups kept by our database host can hold a copy for a short time. If
          you used Google sign-in, Google&apos;s sign-in service (Firebase) may still hold the sign-in record. You can also remove
          StreamSphere from your Google Account&apos;s connected apps.
        </p>
      </Section>
      <Section title="Questions">
        <p>
          <A href={`${REPO}/issues/new/choose`}>Open an issue on GitHub</A>. Issues are public, so please do not include private details.
        </p>
        <p>If this policy changes, we will update this page and its date.</p>
      </Section>
    </InfoPage>
  );
}
