import { useEffect, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { verdictFor } from "../../shared/verdict.ts";
import { missedFacts } from "../look/demos.ts";
import { answerers } from "../results/words.ts";
import { DeletePage } from "../results/DeletePage.tsx";
import { HearIt } from "../results/HearIt.tsx";
import { HedraFilm } from "../results/HedraFilm.tsx";
import { LiveSheet } from "../results/LiveSheet.tsx";
import ResultsView from "../results/ResultsView.tsx";
import { ReviewLink } from "../results/ReviewLink.tsx";
import { problemSentence } from "../results/problem.ts";
import type { Results as ResultsData } from "../results/types.ts";
import { siteUrl } from "../session.ts";
import { Button, Link, Page, Skeleton, SlowNote, useLocation, useRouteParam } from "../ui/index.ts";

interface MessageProps {
  heading: string;
  /** The message takes the place of the button that was pressed. */
  takesFocus?: boolean;
  children: ReactNode;
}

function Message({ heading, takesFocus = false, children }: MessageProps) {
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (takesFocus) title.current?.focus();
  }, [takesFocus]);

  return (
    <div className="stack">
      <h1 ref={title} tabIndex={-1}>
        {heading}
      </h1>
      <p>{children}</p>
      <Button to="/new">Test your page</Button>
    </div>
  );
}

function Loading() {
  return (
    <>
      <Skeleton shape="sheet" />
      <SlowNote>This is taking longer than usual. Check your connection.</SlowNote>
    </>
  );
}

function DemoResults({ slug }: { slug: string }) {
  const results = useQuery(api.results.forDemo, { slug });

  if (results === undefined) return <Loading />;
  if (results === null) {
    return <Message heading="There is no example here">The address may be mistyped.</Message>;
  }

  return (
    <div className="stack stack--loose">
      <div className="stack">
        <h1 className="lede">Example results: {results.title}</h1>
        <p>
          {results.realCount === 0
            ? "The resume is made up. No visitor has answered yet, so yours would be the first real answer."
            : "The resume is made up. The real answers come from visitors to this site."}
        </p>
        {missedFacts[slug] !== undefined && <p>What a quick look misses here: {missedFacts[slug]}</p>}
        <div className="cluster">
          <Button to="/new">Test your page</Button>
          {/* "again", or this browser's last look at the page would come back. */}
          <Button variant="quiet" to={`/look/${encodeURIComponent(slug)}?again`}>
            Look for six seconds yourself
          </Button>
          <Link to="/before-and-after">See a changed page compared</Link>
        </div>
      </div>
      <ResultsView
        results={results}
        imageUrl={siteUrl(`/api/page?demo=${encodeURIComponent(slug)}`)}
      />
    </div>
  );
}

const READER_LEFT_AFTER_MS = 2 * 60_000; // nothing written for so long, and the sheet goes away

/** Whoever is giving their first answer right now. */
function useReaders(ownerKey: string) {
  const pages = useQuery(api.live.forOwner, { ownerKey }) ?? [];
  const [now, setNow] = useState(() => Date.now());
  const isWatching = pages.length > 0;

  // Nobody tells us when a reader closes the tab.
  useEffect(() => {
    if (!isWatching) return;
    const timer = setInterval(() => setNow(Date.now()), 10_000);
    return () => clearInterval(timer);
  }, [isWatching]);

  return pages.filter((page) => now <= page.activeAt + READER_LEFT_AFTER_MS);
}

type Readers = ReturnType<typeof useReaders>;

interface LiveReadersProps {
  readers: Readers;
  imageUrl: string | null;
  /** Says what will happen here while nobody is answering. */
  saysWhatComes: boolean;
}

/** One sheet for each person who is giving their first answer right now. */
function LiveReaders({ readers: here, imageUrl, saysWhatComes }: LiveReadersProps) {
  if (here.length === 0) {
    if (!saysWhatComes) return null;
    return (
      <section className="stack">
        <h2>Watch them remember</h2>
        <p>
          Keep this page open. When somebody names a term from your page, it appears here while they
          are still answering.
        </p>
      </section>
    );
  }
  const writing = here.filter((page) => !page.isLocked).length;
  const count = writing || here.length;
  const people = count === 1 ? "Someone" : `${count} people`;
  return (
    <section className="live-readers">
      {writing > 0 ? (
        <div className="stack">
          <h2>
            {people} {count === 1 ? "is" : "are"} remembering your page
          </h2>
          <p>Terms from your page appear here as they name them, before they see any list.</p>
        </div>
      ) : (
        <div className="stack">
          <h2>
            {people} {count === 1 ? "has" : "have"} answered from memory
          </h2>
          <p>They are at the other questions now.</p>
        </div>
      )}
      <div className="cluster live-sheets">
        {here.map((page) => (
          <LiveSheet key={page.lookId} page={page} imageUrl={imageUrl} />
        ))}
      </div>
    </section>
  );
}

/** On a phone what happens is under the edge of the screen, so a button at the bottom leads there. */
function BelowTheEdge({ target, children }: { target: RefObject<HTMLDivElement | null>; children: string }) {
  const [isBelow, setIsBelow] = useState(false);
  useEffect(() => {
    if (target.current === null) return;
    // A jump can pass the target, so everything above the screen counts as seen.
    const watcher = new IntersectionObserver(([entry]) => {
      setIsBelow(entry !== undefined && !entry.isIntersecting && entry.boundingClientRect.top > 0);
    }, { rootMargin: "100000px 0px -160px 0px" });
    watcher.observe(target.current);
    return () => watcher.disconnect();
  }, [target]);

  if (!isBelow) return null;
  return (
    <div className="live-below">
      <Button
        onClick={() => {
          target.current?.focus({ preventScroll: true });
          target.current?.scrollIntoView({ block: "start" });
        }}
      >
        {children}
      </Button>
    </div>
  );
}

interface OwnerPageProps {
  results: ResultsData;
  ownerKey: string;
  deletion: ReactNode;
}

function OwnerPage({ results, ownerKey, deletion }: OwnerPageProps) {
  const nobodyAnswered = results.realCount === 0;
  // Decided once, so the link does not move away while the owner is copying it.
  const [linkComesFirst] = useState(nobodyAnswered);
  const page = useRef<HTMLDivElement>(null);
  const live = useRef<HTMLDivElement>(null);
  const readers = useReaders(ownerKey);
  const isAnswering = readers.some(({ isLocked }) => !isLocked);
  const showPage = () => {
    page.current?.focus({ preventScroll: true });
    page.current?.scrollIntoView({ block: "start" });
  };
  const script = verdictFor(results);
  const liveReaders = (
    <div ref={live} tabIndex={-1} role="group" aria-label="Right now">
      <LiveReaders readers={readers} imageUrl={results.imageUrl} saysWhatComes={linkComesFirst} />
    </div>
  );
  const newVersion = (
    <section className="stack">
      <h2>Changed your page?</h2>
      <p>
        Test it again with new people. We ask about the same terms wherever the new page allows it,
        and show both counts side by side.
      </p>
      <div className="cluster">
        {/* After the #, as in the results link, so the key is never part of a request. */}
        <Button variant="quiet" to={`/new#${ownerKey}`}>
          Test a new version
        </Button>
        <Link to="/before-and-after">See an example</Link>
      </div>
    </section>
  );
  const hearIt = script !== null && <HearIt script={script} />;
  const reviewLink = <ReviewLink slug={results.slug} isFirstStep={linkComesFirst} ownerKey={ownerKey} />;

  return (
    <div className="stack stack--loose">
      <div className="stack">
        <h1 className="lede">Your results</h1>
        <p>
          Keep the address of this page. It is the only way back to your results, and anyone who
          has it can read and delete them.
        </p>
        {!linkComesFirst && hearIt}
      </div>
      {/* Nothing new goes above the link, so that it stays under the pointer. */}
      {linkComesFirst ? (
        <>
          <div className="live-row">
            {reviewLink}
            <div className="stack stack--loose">
              {!nobodyAnswered && (
                <div>
                  <Button variant="quiet" onClick={showPage}>
                    {answerers(results.realCount, "user")} answered. See what stuck
                  </Button>
                </div>
              )}
              {liveReaders}
            </div>
          </div>
          {hearIt}
        </>
      ) : (
        liveReaders
      )}
      <div ref={page} tabIndex={-1} role="group" aria-label="What stuck">
        <ResultsView
          results={results}
          imageUrl={results.imageUrl}
          ownerKey={ownerKey}
          next={nobodyAnswered ? undefined : newVersion}
        />
      </div>
      {isAnswering ? (
        <BelowTheEdge key="live" target={live}>
          Someone is remembering your page
        </BelowTheEdge>
      ) : (
        linkComesFirst &&
        !nobodyAnswered && (
          <BelowTheEdge key="page" target={page}>
            See what stuck
          </BelowTheEdge>
        )
      )}
      {script !== null && <HedraFilm ownerKey={ownerKey} />}
      {!linkComesFirst && reviewLink}
      {nobodyAnswered && newVersion}
      {deletion}
    </div>
  );
}

function OwnerResults({ ownerKey }: { ownerKey: string }) {
  const results = useQuery(api.results.forOwner, { ownerKey });
  const remove = useMutation(api.resumes.remove);
  const [deletion, setDeletion] = useState<"none" | "running" | "done">("none");
  const [problem, setProblem] = useState<string | null>(null);

  const deletePage = async () => {
    setDeletion("running");
    setProblem(null);
    try {
      await remove({ ownerKey });
      setDeletion("done");
    } catch (error) {
      setDeletion("none");
      setProblem(problemSentence(error, "The page could not be deleted. Try again in a minute."));
    }
  };

  // The query can report the page gone a moment before the mutation returns.
  if (deletion === "done" || (deletion === "running" && results === null)) {
    return (
      <Message heading="Your page is deleted" takesFocus>
        The page image and every answer are gone, and the review link no longer works.
      </Message>
    );
  }
  if (results === undefined) return <Loading />;
  if (results === null) {
    return (
      <Message heading="There are no results here">
        The page was deleted, or the address is not complete. Pages are deleted 30 days after they
        are added.
      </Message>
    );
  }

  return (
    <OwnerPage
      results={results}
      ownerKey={ownerKey}
      deletion={
        <DeletePage
          expiresAt={results.expiresAt}
          deleting={deletion === "running"}
          problem={problem}
          onDelete={() => void deletePage()}
        />
      }
    />
  );
}

export default function Results() {
  const demoSlug = useRouteParam("slug");
  const ownerKey = useLocation().hash.slice(1);

  return (
    <Page title={demoSlug === null ? "Your results" : "Example results"} width="wide">
      {demoSlug !== null ? (
        <DemoResults slug={demoSlug} />
      ) : ownerKey === "" ? (
        <Message heading="This address is not complete">
          Open the full results address you were given when you added your page.
        </Message>
      ) : (
        <OwnerResults key={ownerKey} ownerKey={ownerKey} />
      )}
    </Page>
  );
}
