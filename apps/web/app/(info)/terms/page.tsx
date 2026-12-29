import type { Metadata } from 'next';
import { A, InfoPage, REPO, Section } from '@/components/InfoPage';

export const metadata: Metadata = { title: 'Terms of Use · StreamSphere' };

export default function Terms() {
  return (
    <InfoPage
      title={['Terms', 'of Use']}
      intro="By using StreamSphere you agree to these terms."
      updated="30 December 2026"
      figure={{ figure: 'cabinet', label: 'A server rack' }}
      short={[
        'We help you find where to watch. We do not show any video.',
        'Details can be wrong. Check the app before you pay.',
        'Write honest reviews, and do not attack the site.',
      ]}
    >
      <Section title="What StreamSphere is">
        <p>
          StreamSphere is a free, open-source project built by Python Tech Squad during an internship at Axlero. It helps you find which
          streaming apps in India list a movie or series. It does not host, stream or sell any video.
        </p>
      </Section>
      <Section title="What we do not promise">
        <ul>
          <li>
            <strong>Accuracy.</strong> Availability, prices, ratings and other details come from other services and can be wrong or out of
            date. Check the streaming app before you pay for anything.
          </li>
          <li>
            <strong>Uptime.</strong> The site runs on free hosting. It can be slow or unavailable, and features can change or stop.
          </li>
        </ul>
        <p>
          The site is provided as it is. As far as the law allows, we are not responsible for losses that come from relying on it, such as a
          subscription bought for a title that is no longer there.
        </p>
      </Section>
      <Section title="Your account">
        <ul>
          <li>Use an email address that is yours, and keep your password private.</li>
          <li>If you are under 18, use StreamSphere with the permission of a parent or guardian.</li>
          <li>You can delete your account at any time from your profile.</li>
        </ul>
      </Section>
      <Section title="Reviews">
        <ul>
          <li>A review must be your own honest opinion of StreamSphere. One review per account.</li>
          <li>Your first name, rating, text and date are shown publicly. You can edit or delete your review at any time.</li>
          <li>We may remove spam, abuse, private information or anything unlawful. We do not remove a review for being critical.</li>
        </ul>
      </Section>
      <Section title="Fair use of the site">
        <p>Do not attack the site, try to get into other accounts, get around the request limits, or use it to break the law.</p>
      </Section>
      <Section title="Other people's content">
        <p>
          Posters, titles, names and logos belong to their owners. StreamSphere is not connected to or endorsed by any streaming app. This
          product uses the TMDB API but is not endorsed or certified by TMDB. TV data is from TVmaze under CC BY-SA 4.0. If you own
          something shown here and want it removed, <A href={`${REPO}/issues/new/choose`}>tell us on GitHub</A>.
        </p>
        <p>
          The source code is available under the <A href={`${REPO}/blob/main/LICENSE`}>MIT License</A>.
        </p>
      </Section>
      <Section title="Changes">
        <p>
          If we change these terms, we will update this page and its date. See also the <A href="/privacy">Privacy Policy</A>.
        </p>
      </Section>
    </InfoPage>
  );
}
