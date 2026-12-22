import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Switch } from "../results/Switch.tsx";
import { siteUrl } from "../session.ts";
import { Button, GlanceDots, HighlightLayer, Link, Mark, Sheet, Skeleton } from "../ui/index.ts";
import type { Reveal } from "./types.ts";
import { blankPath, pageWords, placeOnPage, rememberedWords } from "./words.ts";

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
  // At first the page is blank except for what stuck.
  const [showsWhole, setShowsWhole] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const results = useQuery(api.results.forDemo, { slug: reveal.slug });
  const imageUrl = siteUrl(`/api/page?demo=${encodeURIComponent(reveal.slug)}`);

  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);

  const targets = reveal.terms.filter((term) => term.kind === "target");
  const remembered = targets.filter((term) => term.tapped || term.recalled);
  const missed = targets.filter((term) => !term.tapped && !term.recalled);
  const missedAsked = missed.filter((term) => term.asked);
  const missedOther = missed.filter((term) => !term.asked);
  const ownGlance = results?.answers.find((row) => row.answerId === reveal.answerId)?.glance;
  const imagined = reveal.terms.filter((term) => term.kind === "decoy" && term.tapped);
  const marks = targets.flatMap((term) =>
    term.box === null
      ? []
      : [{ id: term.termId, box: term.box, strength: term.tapped || term.recalled ? 1 : 0 }],
  );
  const stuck = marks.filter((mark) => mark.strength > 0);
  // A remembered term without a place would be missing from the blank page, so none is shown.
  const canBlank = image !== "failed" && stuck.length === remembered.length;
  const isWhole = showsWhole || !canBlank;
  const shownMarks = isWhole ? marks : stuck;
  const isFirstAnswer =
    results?.realCount === 1 && results.answers.some((row) => row.answerId === reveal.answerId);

  return (
    <div className="stack look-reveal">
      <section className="split look-result">
        <h1 ref={heading} className="look-verdict look-focus" tabIndex={-1}>
          {rememberedWords(reveal)}
        </h1>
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
            {image === "ready" && canBlank && (
              <svg
                className={isWhole ? "look-blank look-blank--off" : "look-blank"}
                viewBox="0 0 1 1"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path d={blankPath(stuck.map((mark) => mark.box))} fillRule="evenodd" />
              </svg>
            )}
            {image !== "loading" && shownMarks.length > 0 && (
              <HighlightLayer
                boxes={shownMarks}
                description={
                  isWhole
                    ? "Yellow marks on what you remembered, thin outlines on what you missed. The lists on this page name each one."
                    : "Yellow marks on what you remembered, on a page that is otherwise blank. The lists on this page name each one."
                }
              />
            )}
            {image !== "loading" && isWhole && ownGlance !== undefined && (
              <GlanceDots
                points={[{ id: "own", ...ownGlance, tone: "own" }]}
                description={`Your eye went first to the ${placeOnPage(ownGlance)} of the page`}
              />
            )}
          </Sheet>
          {canBlank && (
            <Switch label="Show the whole page" checked={showsWhole} onChange={setShowsWhole} />
          )}
          <figcaption className="muted look-result__caption">
            {image === "failed"
              ? "The page image did not load. The marks still show where each thing was."
              : pageWords(reveal, isWhole)}
            {isWhole &&
              ownGlance !== undefined &&
              " The ringed dot is where you said your eye went first."}
          </figcaption>
        </figure>
        <div className="look-result__details stack">
          <p className="lede">
            {reveal.roleCorrect
              ? `You picked the right job, ${reveal.roleAnswer}.`
              : `The job was ${reveal.roleAnswer}. You picked another one.`}
          </p>
          <dl className="look-lists">
            {missedAsked.length > 0 && (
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
            {remembered.length > 0 && (
              <div>
                <dt>You remembered</dt>
                <dd className="cluster">
                  {remembered.map((term) => (
                    <Mark key={term.termId} tone="remembered">
                      {term.label}
                    </Mark>
                  ))}
                </dd>
              </div>
            )}
            {missedOther.length > 0 && (
              <div>
                <dt>Also on the page, and you missed it</dt>
                <dd>{missedOther.map((term) => term.label).join(", ")}</dd>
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
          <p className="muted">Other things you wrote are not scored.</p>
          <div className="cluster">
            <Button to="/new">Test your own resume</Button>
            {onAnother !== undefined && (
              <Button variant="quiet" onClick={onAnother}>
                Look at another one
              </Button>
            )}
          </div>
          <p className="muted">This resume is made up. The person does not exist.</p>
        </div>
      </section>

      <section className="stack look-everyone">
        <h2 className="title">Everyone who looked at this page</h2>
        {results === undefined && <Skeleton lines={5} />}
        {results === null && <p>The results of this page are not available.</p>}
        {isFirstAnswer && (
          <>
            <p>You are the first to answer this page. New answers appear here live.</p>
            <p>
              <Link to={`/results/demo/${encodeURIComponent(reveal.slug)}`}>
                See the results of this page
              </Link>
            </p>
          </>
        )}
        {results != null && !isFirstAnswer && (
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
