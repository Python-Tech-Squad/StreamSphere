import type { Metadata } from 'next';
import { A, InfoPage, Question, REPO, Section } from '@/components/InfoPage';

export const metadata: Metadata = {
  title: 'FAQ · StreamSphere',
  description: 'What StreamSphere does, what it does not, and where its data comes from.',
};

export default function Faq() {
  return (
    <InfoPage
      title={['Questions,', 'answered']}
      intro="What StreamSphere does, what it does not do, and where its data comes from."
      figure={{ figure: 'dish', label: 'A satellite dish' }}
    >
      <Section title="Using StreamSphere">
        <div>
          <Question q="What does StreamSphere do?">
            You search for a movie or series once, and StreamSphere shows which streaming apps in India list it, as far as our data sources
            know. You can also keep a watchlist and a watch history.
          </Question>
          <Question q="Can I watch movies here?">
            No. StreamSphere does not host, stream or download any video. It points you to the official apps, and you need your own
            subscription there.
          </Question>
          <Question q="Is it free?">Yes. There is no charge and there are no ads.</Question>
          <Question q="Why is the first page sometimes slow?">
            Our free server goes to sleep when nobody is using it. Waking it takes about half a minute, and the page then loads by itself.
          </Question>
        </div>
      </Section>
      <Section title="Where the data comes from">
        <div>
          <Question q="Which sources do you use?">
            Public APIs: <A href="https://www.tvmaze.com">TVmaze</A> and <A href="https://www.omdbapi.com">OMDb</A>, and{' '}
            <A href="https://www.themoviedb.org">TMDB</A>, whose streaming data comes from <A href="https://www.justwatch.com">JustWatch</A>
            . We do not copy data from the streaming apps.
          </Question>
          <Question q="Is it always correct?">
            No. We show what our data sources list, and streaming apps add and remove titles all the time. Please check the app itself
            before you pay for a plan or a rental.
          </Question>
          <Question q="Why does a title show no streaming app?">
            Our sources may have no information for it. This is common for movies at the moment. It does not mean that the title is not
            streaming anywhere.
          </Question>
          <Question q="How often is it updated?">
            A sync is scheduled every night, and searching for a title can fetch it again. We run on free hosting, so a sync can be late.
          </Question>
        </div>
      </Section>
      <Section title="The project and your account">
        <div>
          <Question q="Is StreamSphere connected to Netflix, Prime Video or the other apps?">
            No. It is an independent project. Names, logos and posters belong to their owners and are shown only to identify the titles and
            apps.
          </Question>
          <Question q="Are the reviews real?">
            Reviews can only be written by someone with an account, one per account. Read them, or add yours, on the{' '}
            <A href="/reviews">Reviews page</A>.
          </Question>
          <Question q="I found a bug or have an idea. What should I do?">
            Please <A href={`${REPO}/issues/new/choose`}>open an issue on GitHub</A>. We review each one. Developers are welcome to send a
            pull request too.
          </Question>
          <Question q="How do I delete my account?">
            Open your <A href="/profile">profile</A>, scroll to the end and choose Delete my account. The{' '}
            <A href="/privacy">Privacy Policy</A> says what is removed.
          </Question>
        </div>
      </Section>
    </InfoPage>
  );
}
