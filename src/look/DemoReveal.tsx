import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { BlankPaper } from "../results/BlankPaper.tsx";
import { SavePicture } from "../results/SavePicture.tsx";
import { printedLabels } from "../results/StuckLabels.tsx";
import type { StuckLabel } from "../results/StuckLabels.tsx";
import { Switch } from "../results/Switch.tsx";
import { answerers } from "../results/words.ts";
import { isFramed } from "../router.tsx";
import { siteUrl } from "../session.ts";
import { Button, GlanceDots, HighlightLayer, Link, Sheet, Skeleton } from "../ui/index.ts";
import { missedFactOf } from "./demos.ts";
import { Tally } from "./Tally.tsx";
import { cameUp, isNotReached } from "./types.ts";
import type { Reveal } from "./types.ts";
import {
  NOT_SCORED,
  caughtWords,
  choiceWords,
  lessonWords,
  pageWords,
  placeOnPage,
  tooFewAnswersWords,
  verdictWords,
  writtenWords,
} from "./words.ts";

// Loaded after the look, so the first screen stays small.
const ResultsView = lazy(() => import("../results/ResultsView.tsx"));

export interface DemoRevealProps {
  reveal: Reveal;
  onAnother: (() => void) | undefined;
}

/** The made-up resume comes back with this person's marks, above everyone's live results. */
export function DemoReveal({ reveal, onAnother }: DemoRevealProps) {
  // The marks wait for the image, so the highlighter is seen drawing on the page.
  const [image, setImage] = useState<"loading" | "ready" | "failed">("loading");
  // At first the page is blank, with only what stuck written near its place.
  const [showsWhole, setShowsWhole] = useState(false);
  // On a phone the full report is seven screens long, so it waits for a press.
  const [showsEveryone, setShowsEveryone] = useState(() => window.matchMedia("(min-width: 56rem)").matches);
  const heading = useRef<HTMLHeadingElement>(null);
  const everyone = useRef<HTMLHeadingElement>(null);
  const results = useQuery(api.results.forDemo, { slug: reveal.slug });
  const imageUrl = siteUrl(`/api/page?demo=${encodeURIComponent(reveal.slug)}`);

  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);

  const targets = reveal.terms.filter((term) => term.kind === "target");
  const remembered = targets.filter(cameUp);
  const inPart = targets.filter((term) => term.partly);
  const notReached = targets.filter(isNotReached);
  const missed = targets.filter((term) => !cameUp(term) && !term.partly && term.reached);
  const missedAsked = missed.filter((term) => term.asked);
  const labelsOf = (terms: typeof targets) => terms.map((term) => term.label);
  const extras = reveal.terms.filter((term) => term.kind === "extra");
  const named = [...reveal.terms.filter((term) => term.recalled), ...reveal.printed].map(({ label }) => label);
  const written = writtenWords(reveal.words);
  const caught = caughtWords({
    hits: reveal.hits,
    targets: reveal.targets,
    onScreen: targets.filter((term) => term.reached).length,
    hitsOnScreen: remembered.filter((term) => term.reached).length,
  });
  const lesson =
    missedFactOf(reveal.slug, named) ?? lessonWords(labelsOf(missedAsked), labelsOf(notReached.filter((term) => term.asked)));
  const marks = [
    ...[...targets, ...extras].flatMap((term) =>
      term.box === null
        ? []
        : [{ id: term.termId, box: term.box, strength: cameUp(term) ? 1 : 0, isUntested: term.kind === "extra" }],
    ),
    ...reveal.printed.flatMap(({ key, boxes }) =>
      boxes.map((box, index) => ({ id: `${key}/${index}`, box, strength: 1, isUntested: true })),
    ),
  ];
  const stuckTerms = [...remembered, ...extras].flatMap(({ termId, label, box, kind }): StuckLabel[] =>
    box === null
      ? []
      : [{ id: termId, label, box, strength: 1, tone: kind === "extra" ? "untested" : "remembered" }],
  );
  const stuck = [...stuckTerms, ...printedLabels(reveal.printed)];
  // A remembered term without a place would be missing from the blank page, so none is shown.
  const canBlank = image !== "failed" && stuckTerms.length === remembered.length + extras.length;
  const isWhole = showsWhole || !canBlank;
  const shownMarks = isWhole ? marks : marks.filter((mark) => mark.strength > 0);
  const isAmongAnswers = results?.answers.some((row) => row.answerId === reveal.answerId) ?? false;
  const tooFewAnswers = results == null ? null : tooFewAnswersWords(results.realCount, isAmongAnswers);
  const leadsToBoth = tooFewAnswers !== null && !isFramed; // on /both this page stands in a frame

  return (
    <div className="stack look-reveal">
      <section className="split look-result">
        <div className="stack stack--tight">
          <h1 ref={heading} className="look-verdict look-focus" tabIndex={-1}>
            {written ?? verdictWords(reveal)}
          </h1>
          {(written !== null || notReached.length > 0) && <p className="look-caught">{caught}</p>}
          {lesson !== null && <p className="lede">{lesson}</p>}
        </div>
        <figure className="look-result__page stack stack--tight">
          <Sheet
            pageWidth={reveal.pageWidth}
            pageHeight={reveal.pageHeight}
            imageUrl={imageUrl}
            imageAlt="The resume you looked at"
            fit="viewport"
            onImageLoad={() => setImage("ready")}
            onImageError={() => setImage("failed")}
          >
            {/* On the blank page these lie under the paper. */}
            {image !== "loading" && shownMarks.length > 0 && (
              <div aria-hidden={!isWhole}>
                <HighlightLayer
                  boxes={shownMarks}
                  description="Yellow marks on what you remembered, pale ones on other words you wrote, thin outlines on the other terms we tested. The list on this page names each one."
                />
              </div>
            )}
            {image === "ready" && canBlank && (
              <BlankPaper
                terms={stuck}
                pageWidth={reveal.pageWidth}
                pageHeight={reveal.pageHeight}
                isOff={isWhole}
              />
            )}
            {image !== "loading" && isWhole && (
              <GlanceDots
                points={[{ id: "own", ...reveal.glance, tone: "own" }]}
                description={`You said your eye went first to the ${placeOnPage(reveal.glance)} of the page`}
              />
            )}
          </Sheet>
          {canBlank && (
            <div className="cluster sheet-controls">
              <Switch label="Show the whole page" checked={showsWhole} onChange={setShowsWhole} />
              {stuck.length > 0 && (
                <SavePicture
                  picture={{
                    heading: "I saw a resume for six seconds. This is what stuck.",
                    foot: "The resume is made up.",
                    terms: stuck,
                    pageWidth: reveal.pageWidth,
                    pageHeight: reveal.pageHeight,
                  }}
                />
              )}
            </div>
          )}
          <figcaption className="muted look-result__caption">
            {image === "failed"
              ? "The page image did not load. The marks still show where each thing was."
              : pageWords(
                  {
                    hits: reveal.hits,
                    targets: reveal.targets,
                    extras: extras.length + reveal.printed.length,
                    inPart: inPart.length,
                    notReached: notReached.length,
                  },
                  isWhole,
                )}
            {/* Beside an empty page it answers the first question. */}
            {stuck.length === 0 && ` ${NOT_SCORED}`}
            {isWhole && " The ringed dot is where you said your eye went first."}
          </figcaption>
        </figure>
        <div className="look-result__details stack">
          <p>
            {reveal.roleCorrect
              ? `You picked the right job, ${reveal.roleAnswer}.`
              : `The job was ${reveal.roleAnswer}. You picked another one.`}{" "}
            {choiceWords(reveal.glance, reveal.call)}
          </p>
          <div className="cluster">
            <Button to="/new">Test your own resume</Button>
            {onAnother !== undefined && (
              <Button variant="quiet" onClick={onAnother}>
                Look at another
              </Button>
            )}
          </div>
          <Tally reveal={reveal} saysNotScored={stuck.length > 0} />
        </div>
      </section>

      <section className="stack look-everyone">
        <h2 ref={everyone} className="title look-focus" tabIndex={-1}>
          {leadsToBoth ? "Now see the owner's side" : "Everyone who looked at this page"}
        </h2>
        {results === undefined && <Skeleton lines={5} />}
        {results === null && <p>The results of this page are not available.</p>}
        {tooFewAnswers !== null && (
          <>
            {leadsToBoth && (
              <>
                <p>
                  Look once more, with the owner's page beside you. What you name lights up there
                  while you write.
                </p>
                <Button to="/both">See both sides at once</Button>
              </>
            )}
            <p className="muted">
              {tooFewAnswers}{" "}
              <Link to={`/results/demo/${encodeURIComponent(reveal.slug)}`}>
                See the results of this page
              </Link>
            </p>
          </>
        )}
        {results != null && tooFewAnswers === null && (
          showsEveryone ? (
            <Suspense fallback={<Skeleton lines={5} />}>
              <ResultsView
                results={results}
                highlightAnswerId={reveal.answerId}
                imageUrl={imageUrl}
              />
            </Suspense>
          ) : (
            <>
              <p>{answerers(results.realCount, results.kind)} so far.</p>
              <Button variant="quiet" onClick={() => {
                  setShowsEveryone(true);
                  // The pressed button goes away.
                  everyone.current?.focus();
                }}>
                Show what they remembered
              </Button>
            </>
          )
        )}
      </section>

      <section className="stack look-everyone">
        <h2 className="title">What would they remember of yours?</h2>
        <Button to="/new" size="large">
          Test your own resume
        </Button>
        <p>
          <Link to="/before-and-after">See what one change to a page can do</Link>
        </p>
      </section>
    </div>
  );
}
