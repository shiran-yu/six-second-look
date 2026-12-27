import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Race } from "../look/Race.tsx";
import { Button, Link, Page } from "../ui/index.ts";

const repository = "https://github.com/shiran-yu/six-second-look";
const code = (path: string) => `${repository}/blob/main/${path}`;

export default function Judges() {
  const demos = useQuery(api.resumes.demos, {});
  const speechEnabled = useQuery(api.assemblyai.enabled, {});
  const readsLinks = useQuery(api.postings.enabled, {});
  const slug = demos?.[0]?.slug;

  return (
    <Page title="For judges">
      <article className="stack stack--loose">
        <header className="stack">
          <h1 className="title">For judges</h1>
          <p>
            Show your resume to a real person for six seconds, then see what stuck. No account is
            needed for anything here.
          </p>
        </header>

        <section className="stack">
          <h2>1. Both sides, about a minute</h2>
          <p>
            Take the look yourself. Beside it the resume's owner sees the words you remember light
            up while you write them, and what the server does.
            {speechEnabled !== false &&
              ' Choose "Answer the first question by voice" on the cover to try AssemblyAI live.'}{" "}
            When you finish, press "Play it back" on the owner's side (or "Play back what came to
            mind" after a solo look) to watch your words land again in order.
          </p>
          <Button to="/both">Open both sides</Button>
        </section>

        <section className="stack">
          <h2>2. Can you get the page twice?</h2>
          {slug !== undefined && <Race slug={slug} />}
          <p>
            Checking the ticket and marking it as used are one Convex transaction, so only one
            request can find it unused. A scheduled function then closes the look, whether or not
            the browser is still there. After a solo look on the cover, the server receipt under the
            page also offers "Try to fetch it again" to test your own spent ticket live. The code is
            in <a href={code("convex/looks.ts")}>convex/looks.ts</a> and{" "}
            <a href={code("src/look/TicketReceipt.tsx")}>src/look/TicketReceipt.tsx</a>.
          </p>
        </section>

        <section className="stack">
          <h2>3. A room, alone or with your phone</h2>
          <p>
            Open a room on a laptop, press "Send in five practice readers", which are made up, and
            "Start for everyone". Their words are there half a minute later. Or scan the code with a
            phone and look with them: one press reaches every phone through one live query.
          </p>
          <Button variant="quiet" to="/room">
            Open a room
          </Button>
        </section>

        <section className="stack">
          <h2>4. As the owner</h2>
          <p>
            Open "Test a resume", press "Try it with a made-up resume", and create the test with one
            more press.
            {readsLinks === true &&
              ' To see Firecrawl work, press "Let Firecrawl read a job": it reads a made-up posting from its link, and step 3 draws a job-match map showing where the posting\'s terms sit on your covered page before anyone looks. The link of a real job works too.'}{" "}
            Or see a finished one: a page tested, changed and tested again. That example has made-up
            answers.
          </p>
          <div className="cluster">
            <Button variant="quiet" to="/new">
              Test a resume
            </Button>
            <Button variant="quiet" to="/before-and-after">
              Before and after
            </Button>
            {readsLinks === true && (
              <Button variant="quiet" to="/new?example=link">
                Let Firecrawl read a job
              </Button>
            )}
          </div>
        </section>

        <section className="stack">
          <h2>What the partners do</h2>
          <ul className="stack stack--tight">
            <li>
              Convex: the one look, the clock, live results, rooms, page images and deletion.{" "}
              <a href={code("convex/convex.config.ts")}>Four components</a> serve the site, limit
              how often one address can ask, count the finished looks, and try a posting again when
              reading it fails.
            </li>
            <li>
              AssemblyAI writes down what a reader says from memory, while they speak (
              <a href={code("convex/assemblyai.ts")}>convex/assemblyai.ts</a>,{" "}
              <a href={code("src/look/liveWords.ts")}>src/look/liveWords.ts</a>,{" "}
              <a href={code("tests/data/partner-runs.json")}>recorded runs</a>).
              {speechEnabled === false && " It is switched off on this copy of the site."}
            </li>
            <li>
              Firecrawl reads a job posting from its link, so that what the job asks for is tested
              first. On 2026-12-25 it read{" "}
              <a href={code("tests/data/partner-runs.json")}>11 of 12 real postings</a>.
              {readsLinks === false && " It is switched off on this copy of the site."}
            </li>
          </ul>
          <p>
            <a href={repository}>The code</a>, <a href={code("hackathon.md")}>the build log</a>,{" "}
            <a href={code("CLAIMS.md")}>every claim and its test</a> (
            <a href={code("scripts/check-claims.mjs")}>checked on push</a>),{" "}
            <a href={code("LIMITS.md")}>the limits</a>, and <Link to="/how">how it works</Link>.
          </p>
        </section>
      </article>
    </Page>
  );
}
