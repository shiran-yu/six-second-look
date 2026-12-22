import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { siteUrl } from "../session.ts";
import { Button, HighlightLayer, Mark, Sheet, Skeleton } from "../ui/index.ts";
import type { Reveal } from "./types.ts";
import { rememberedSentence } from "./words.ts";

// Loaded after the look, so the first screen stays small.
const ResultsView = lazy(() => import("../results/ResultsView.tsx"));

export interface DemoRevealProps {
  reveal: Reveal;
  onAnother: (() => void) | undefined;
}

/** The made-up resume comes back with this person's marks, above everyone's live results. */
export function DemoReveal({ reveal, onAnother }: DemoRevealProps) {
  const [imageFailed, setImageFailed] = useState(false);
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
  const imagined = reveal.terms.filter((term) => term.kind === "decoy" && term.tapped);
  const marks = targets.flatMap((term) =>
    term.box === null
      ? []
      : [{ id: term.termId, box: term.box, strength: term.tapped || term.recalled ? 1 : 0 }],
  );

  return (
    <div className="stack look-reveal">
      <section className="split">
        <div className="stack">
          <h1 ref={heading} className="look-verdict look-focus" tabIndex={-1}>
            {rememberedSentence(reveal)}
          </h1>
          <p className="lede">
            {reveal.roleCorrect
              ? `You picked the right job, ${reveal.roleAnswer}.`
              : `The job was ${reveal.roleAnswer}. You picked another one.`}
          </p>
          <dl className="look-lists">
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
            {missed.length > 0 && (
              <div>
                <dt>On the page, and you missed it</dt>
                <dd>{missed.map((term) => term.label).join(", ")}</dd>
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
        <figure className="stack stack--tight">
          <Sheet
            pageWidth={reveal.pageWidth}
            pageHeight={reveal.pageHeight}
            imageUrl={imageUrl}
            imageAlt="The resume you looked at"
            fit="viewport"
            onImageError={() => setImageFailed(true)}
          >
            <HighlightLayer
              boxes={marks}
              description="Yellow marks on what you remembered, thin outlines on what you missed. The lists on this page name each one."
            />
          </Sheet>
          <figcaption className="muted">
            {imageFailed
              ? "The page image did not load. The marks still show where each thing was."
              : "Yellow is what you remembered. A thin outline is what you missed."}
          </figcaption>
        </figure>
      </section>

      <section className="stack look-everyone">
        <h2 className="title">Everyone who looked at this page</h2>
        {results === undefined && <Skeleton lines={5} />}
        {results === null && <p>The results of this page are not available.</p>}
        {results != null && (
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
