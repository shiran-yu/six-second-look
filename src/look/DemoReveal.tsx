import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { BlankPaper } from "../results/BlankPaper.tsx";
import { SavePicture } from "../results/SavePicture.tsx";
import type { StuckLabel } from "../results/StuckLabels.tsx";
import { Switch } from "../results/Switch.tsx";
import { siteUrl } from "../session.ts";
import { Button, GlanceDots, HighlightLayer, Link, Mark, Sheet, Skeleton } from "../ui/index.ts";
import { missedFacts } from "./demos.ts";
import { cameUp, isNotReached } from "./types.ts";
import type { Reveal } from "./types.ts";
import { lessonWords, notReachedWords, pageWords, placeOnPage, tooFewAnswersWords, verdictWords } from "./words.ts";

// Loaded after the look, so the first screen stays small.
const ResultsView = lazy(() => import("../results/ResultsView.tsx"));

const NOT_SCORED = "The name and other words you wrote are not scored.";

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
  const heading = useRef<HTMLHeadingElement>(null);
  const results = useQuery(api.results.forDemo, { slug: reveal.slug });
  const imageUrl = siteUrl(`/api/page?demo=${encodeURIComponent(reveal.slug)}`);

  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);

  const verdict = verdictWords(reveal);
  const targets = reveal.terms.filter((term) => term.kind === "target");
  const remembered = targets.filter(cameUp);
  const fromMemory = remembered.filter((term) => term.recalled);
  const fromList = remembered.filter((term) => !term.recalled);
  const inPart = targets.filter((term) => term.partly);
  const notReached = targets.filter(isNotReached);
  const missed = targets.filter((term) => !cameUp(term) && !term.partly && term.reached);
  const missedAsked = missed.filter((term) => term.asked);
  const labelsOf = (terms: typeof targets) => terms.map((term) => term.label);
  const missedFact = reveal.roleCorrect ? undefined : missedFacts[reveal.slug];
  const lesson =
    missedFact ?? lessonWords(labelsOf(missedAsked), labelsOf(notReached.filter((term) => term.asked)));
  const missedOther = missed.filter((term) => !term.asked);
  const extras = reveal.terms.filter((term) => term.kind === "extra");
  const ownGlance = results?.answers.find((row) => row.answerId === reveal.answerId)?.glance;
  const imagined = reveal.terms.filter((term) => term.kind === "decoy" && cameUp(term));
  const marks = [...targets, ...extras].flatMap((term) =>
    term.box === null
      ? []
      : [{ id: term.termId, box: term.box, strength: cameUp(term) ? 1 : 0, isUntested: term.kind === "extra" }],
  );
  const stuck = [...remembered, ...extras].flatMap(({ termId, label, box, kind }): StuckLabel[] =>
    box === null
      ? []
      : [{ id: termId, label, box, strength: 1, tone: kind === "extra" ? "untested" : "remembered" }],
  );
  // A remembered term without a place would be missing from the blank page, so none is shown.
  const canBlank = image !== "failed" && stuck.length === remembered.length + extras.length;
  const isWhole = showsWhole || !canBlank;
  const shownMarks = isWhole ? marks : marks.filter((mark) => mark.strength > 0);
  const isAmongAnswers = results?.answers.some((row) => row.answerId === reveal.answerId) ?? false;
  const tooFewAnswers = results == null ? null : tooFewAnswersWords(results.realCount, isAmongAnswers);

  return (
    <div className="stack look-reveal">
      <section className="split look-result">
        <div className="stack stack--tight">
          <h1 ref={heading} className="look-verdict look-focus" tabIndex={-1}>
            {verdict.headline}
          </h1>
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
                  description="Yellow marks on what you remembered, a line under what you named and we did not test, thin outlines on the other terms we tested. The lists on this page name each one."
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
            {image !== "loading" && isWhole && ownGlance !== undefined && (
              <GlanceDots
                points={[{ id: "own", ...ownGlance, tone: "own" }]}
                description={`You said your eye went first to the ${placeOnPage(ownGlance)} of the page`}
              />
            )}
          </Sheet>
          {canBlank && (
            <Switch label="Show the whole page" checked={showsWhole} onChange={setShowsWhole} />
          )}
          <figcaption className="muted look-result__caption">
            {image === "failed"
              ? "The page image did not load. The marks still show where each thing was."
              : pageWords(
                  {
                    hits: reveal.hits,
                    targets: reveal.targets,
                    extras: extras.length,
                    inPart: inPart.length,
                    notReached: notReached.length,
                  },
                  isWhole,
                )}
            {/* Beside an empty page it answers the first question. */}
            {stuck.length === 0 && ` ${NOT_SCORED}`}
            {isWhole &&
              ownGlance !== undefined &&
              " The ringed dot is where you said your eye went first."}
          </figcaption>
        </figure>
        <div className="look-result__details stack">
          <p>
            {verdict.rest}{" "}
            {reveal.roleCorrect
              ? `You picked the right job, ${reveal.roleAnswer}.`
              : `The job was ${reveal.roleAnswer}. You picked another one.`}
          </p>
          <div className="cluster">
            <Button to="/new">Test your own resume</Button>
            {onAnother !== undefined && (
              <Button variant="quiet" onClick={onAnother}>
                Look at another one
              </Button>
            )}
            {canBlank && stuck.length > 0 && (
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
          <dl className="look-lists">
            {missedAsked.length > (missedFact === undefined ? 2 : 0) && (
              <div>
                <dt>
                  {missedAsked.length === 1
                    ? "The job asks for this. It was on the page and you missed it."
                    : "The job asks for these. They were on the page and you missed them."}
                </dt>
                <dd>
                  <strong>{missedAsked.map((term) => term.label).join(", ")}</strong>
                </dd>
              </div>
            )}
            {fromMemory.length > 0 && (
              <div>
                <dt>You wrote these before you saw the list</dt>
                <dd className="cluster">
                  {fromMemory.map((term) => (
                    <Mark key={term.termId} tone="remembered">
                      {term.label}
                    </Mark>
                  ))}
                </dd>
              </div>
            )}
            {fromList.length > 0 && (
              <div>
                <dt>You picked these from the list, which can be a good guess</dt>
                <dd className="cluster">
                  {fromList.map((term) => (
                    <Mark key={term.termId} tone="remembered">
                      {term.label}
                    </Mark>
                  ))}
                </dd>
              </div>
            )}
            {inPart.length > 0 && (
              <div>
                <dt>
                  You wrote part of {inPart.length === 1 ? "this" : "these"}. Only the whole term
                  counts
                </dt>
                <dd>
                  {inPart
                    .map((term) => (term.asked ? `${term.label} (asked by the posting)` : term.label))
                    .join(", ")}
                </dd>
              </div>
            )}
            {missedOther.length > 0 && (
              <div>
                <dt>Also on the page, and you missed it</dt>
                <dd>{missedOther.map((term) => term.label).join(", ")}</dd>
              </div>
            )}
            {extras.length > 0 && (
              <div>
                <dt>Named without help. On the page, and not part of the score</dt>
                <dd className="cluster">
                  {extras.map((term) => (
                    <span key={term.termId}>
                      <Mark tone="untested">{term.label}</Mark>
                      {term.asked && <span className="muted"> (asked by the posting)</span>}
                    </span>
                  ))}
                </dd>
              </div>
            )}
            {notReached.length > 0 && (
              <div>
                <dt>{notReachedWords(notReached.length)}</dt>
                <dd>{notReached.map((term) => term.label).join(", ")}</dd>
              </div>
            )}
            {imagined.length > 0 && (
              <div>
                <dt>Never on the page</dt>
                <dd className="cluster">
                  {imagined.map((term) => (
                    <Mark key={term.termId} tone="decoy">
                      {term.label}
                    </Mark>
                  ))}
                </dd>
              </div>
            )}
          </dl>
          {stuck.length > 0 && <p className="muted">{NOT_SCORED}</p>}
          <p className="muted">This resume is made up. The person does not exist.</p>
        </div>
      </section>

      <section className="stack look-everyone">
        <h2 className="title">Everyone who looked at this page</h2>
        {results === undefined && <Skeleton lines={5} />}
        {results === null && <p>The results of this page are not available.</p>}
        {tooFewAnswers !== null && (
          <>
            <p>{tooFewAnswers}</p>
            <p>
              <Link to={`/results/demo/${encodeURIComponent(reveal.slug)}`}>
                See the results of this page
              </Link>
            </p>
          </>
        )}
        {results != null && tooFewAnswers === null && (
          <Suspense fallback={<Skeleton lines={5} />}>
            <ResultsView
              results={results}
              highlightAnswerId={reveal.answerId}
              imageUrl={imageUrl}
            />
          </Suspense>
        )}
      </section>

      <section className="stack look-everyone">
        <h2 className="title">What would they remember of yours?</h2>
        <Button to="/new" size="large">
          Test your own resume
        </Button>
      </section>
    </div>
  );
}
