import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Button, Link, Page } from "../ui/index.ts";
import "../look/look.css";

const study2012 =
  "https://web.archive.org/web/20181220194438/http://www.bu.edu/com/files/2018/10/TheLadders-EyeTracking-StudyC2.pdf";
const study2018 =
  "https://web.archive.org/web/20210110010358/https://www.theladders.com/static/images/basicSite/pdfs/TheLadders-EyeTracking-StudyC2.pdf";
const critique2020 = "https://www.ere.net/articles/is-the-6-second-resume-scan-a-myth";

export default function How() {
  const speechEnabled = useQuery(api.assemblyai.enabled, {});
  const readsLinks = useQuery(api.postings.enabled, {});
  const filmEnabled = useQuery(api.verdicts.enabled, {});

  return (
    <Page title="How it works">
      <article className="stack stack--loose look-how">
        <h1 className="title">How it works</h1>

        <section className="stack">
          <h2>What is measured</h2>
          <p>
            One person sees one page for six seconds. Then the page goes and they answer five
            questions: what they remember, which job it is for, which terms they saw, where their
            eye went first, and whether they would call.
          </p>
          <p>
            The terms come from the resume. Those the job posting also asks for are tested first,
            and other terms from the page fill the rest. A new version of a page is
            tested first on up to two terms that were absent before and are on it now, then on the terms
            of the one before, where the page still says them. Mixed in are others that we did not find on
            the page. They fit the same job and are of the same kinds: a tool for a tool, an ability for an
            ability, an invented employer for an employer. Among these, tools and certificates
            the posting asks for come first. Some people tap whatever they expect to see, and these catch the
            careless ones. On 12 test pages, 7 of 60 of these terms were hinted at by the page, so
            the owner can remove them.
          </p>
        </section>

        <section className="stack">
          <h2>How the score works</h2>
          <p>
            The score is the share of real terms a person remembered, minus the share of absent
            terms they gave. A term counts once, whether they named it from memory or tapped it. A
            term they never scrolled to counts as not remembered, unless they wrote it from memory,
            and the results say so.
          </p>
          <p>
            Say someone remembers 4 of 7 real terms and gives 1 of 5 absent ones. That is 57 percent
            minus 20 percent, so 37. Tapping everything scores 0.
          </p>
          <p>
            This catches careless tapping, not clever guessing. On 12 test pages, two AI readers who
            never saw the page and guessed from the list alone averaged 62 and 53. Give more weight
            to what people named from memory. They wrote that before they saw the list.
          </p>
          <p>
            Sample answers on the made-up resumes are grey, labelled, and never counted. A few
            answers say little, so read small numbers as hints.
          </p>
          <p>
            After a change you can test a new version from your results page. It asks about the same
            terms where it can, and about up to two that you added, and shows both counts side by
            side. A browser that opened one of the ten versions before is refused, so the two groups should be
            different people.
          </p>
        </section>

        <section className="stack">
          <h2>What the timer can and cannot stop</h2>
          <p>
            The server hands the page out once per look. Reloading does not bring it back, and the
            questions stay closed until the server's own clock has run out. The six seconds on
            screen are counted in the browser from the moment the page appears, so a slow connection
            does not shorten them. <Link to="/judges">Try to get a page twice</Link>.
          </p>
          <p>
            On a real person's page each browser gets one look, and the questions close 15 minutes
            after it. The same browser may start one more try within a minute, in case the picture
            never arrived, but not once it has reached the first question. A made-up resume can be
            looked at again, and only the latest answer from a browser counts.
          </p>
          <p>
            It cannot stop a screenshot, a second phone, or someone who asks for another look from a
            different browser. Send the link to people you trust, and cover your contact details
            first.
          </p>
        </section>

        <section className="stack">
          <h2>Where six seconds comes from</h2>
          <p>
            In 2012 the job site TheLadders tracked the eyes of 30 recruiters and{" "}
            <a href={study2012}>reported about six seconds</a> for the first yes or no. In 2018 it{" "}
            <a href={study2018}>reported 7.4 seconds</a>.
          </p>
          <p>
            The number is contested. The 2012 report also promoted the company's own resume writing
            service, and the 2018 one does not say how many recruiters took part.{" "}
            <a href={critique2020}>A recruiter's critique from 2020</a> lists what is missing. We use
            six seconds as a short, fixed first look, not as a fact about how every recruiter reads.
          </p>
        </section>

        <section className="stack">
          <h2>What is stored, and for how long</h2>
          <ul className="stack stack--tight">
            <li>
              Your resume file and its full text stay in your browser. The server gets a picture of
              one page with your covers painted in, a tiny blurred copy, the terms being tested, up
              to twelve other terms from the page, where each one is, what the posting asks for and
              the page does not say, the job titles offered, and a random key for this browser.
            </li>
            <li>
              Answers are stored with the page, and so is the part of the page that was on the
              reviewer's screen, which tells the owner which terms nobody scrolled to. The words a reviewer types or says from memory are stored too, and
              only the page's owner sees them. While the first answer is being given, the owner sees which terms of the page it names so far. How many seconds after the look each term first came up is kept with the answer, so that the owner can play it back. We do not ask reviewers for a name. A
              random key in the browser keeps it to one answer per browser.
            </li>
            <li>
              A room keeps the random key of each browser in it, how far each one is and which terms
              its first answer named. The big screen shows counts and no names, and the host can show the page there once everyone has answered or the words are up. That goes when the host closes the
              room, or within an hour after its three hours are over. The answers stay with the page.
            </li>
            <li>
              A page you add and its answers are deleted after 30 days, or when you press delete on
              your results page. A new version is stored with a link to the ones before it. Its
              results show the terms and counts of the last one and where its remembered terms stood,
              never its picture or anyone's words.
            </li>
            <li>
              Answers to the made-up resumes are kept until we change that resume. What you wrote is
              compared with the resume and then dropped. Which of its printed words you named is
              kept, and when.
            </li>
            <li>
              From a job posting we keep the link, the title, the employer and the terms, for up to
              about 70 days. Text you paste is not kept. What we found in it is deleted with the last
              version of your page that uses it, or after a day if you never finish one.
            </li>
            <li>
              To limit misuse we count requests by network address. Those counts are deleted every
              day.
            </li>
          </ul>
        </section>

        <section className="stack">
          <h2>Which service does what</h2>
          <dl className="look-lists">
            <div>
              <dt>Convex</dt>
              <dd>
                Runs the site, the clock, the database and the live results, and holds the page
                pictures.
              </dd>
            </div>
            <div>
              <dt>Firecrawl</dt>
              <dd>
                {readsLinks === undefined && "Checking whether links can be read."}
                {readsLinks === false &&
                  "Not switched on. It would read a job posting from its link. For now, you paste the text."}
                {readsLinks === true &&
                  "Reads a job posting when you give a link. It gets the link and nothing about you or your resume. If you paste the text, it is not used."}
              </dd>
            </div>
            <div>
              <dt>AssemblyAI</dt>
              <dd>
                {speechEnabled === undefined && "Checking whether spoken answers are switched on."}
                {speechEnabled === false &&
                  "Not switched on. It would turn a spoken answer into text. For now, answers are typed."}
                {speechEnabled === true &&
                  "Writes down a spoken answer while the person speaks, only after they agree. The voice goes from the browser straight to AssemblyAI's servers in the EU and never reaches us. AssemblyAI says it does not train its models on what those servers receive, but gives no date for deleting it. Typing sends it nothing."}
              </dd>
            </div>
            <div>
              <dt>Hedra</dt>
              <dd>
                {filmEnabled === undefined && "Checking whether films are switched on."}
                {filmEnabled === false &&
                  "Not switched on. It would turn the summary of your results into a short film."}
                {filmEnabled === true &&
                  "Can turn the summary of your results into a short film. The button appears only when our Hedra account can pay for one, and every film is labelled."}{" "}
                The read-aloud button is your browser's own voice.
              </dd>
            </div>
          </dl>
        </section>

        <div className="cluster look-how__next">
          <Button to="/">Try a look</Button>
          <Link to="/results/demo/demo-3">See example results</Link>
        </div>
      </article>
    </Page>
  );
}
