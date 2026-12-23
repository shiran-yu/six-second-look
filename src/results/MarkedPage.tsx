import { useState } from "react";
import { GlanceDots, HighlightLayer, Mark, Sheet, SheetBox } from "../ui/index.ts";
import type { GlancePoint, HighlightBox } from "../ui/index.ts";
import { BlankPaper } from "./BlankPaper.tsx";
import { Switch } from "./Switch.tsx";
import type { Results } from "./types.ts";
import { namedExtras, stuckTerms, termReadout } from "./words.ts";

export interface MarkedPageProps {
  results: Results;
  imageUrl: string | null;
  highlightAnswerId: string | undefined;
  showSamples: boolean;
  linkedTermId: string | null;
  onLink: (termId: string | null) => void;
}

/**
 * The tested page with a highlighter mark on each term, as strong as it was remembered. Once someone
 * has answered it is at first blank except for the terms that were remembered.
 */
export function MarkedPage({
  results,
  imageUrl,
  highlightAnswerId,
  showSamples,
  linkedTermId,
  onLink,
}: MarkedPageProps) {
  // A visitor who has just placed a dot sees it at once.
  const [showGlances, setShowGlances] = useState(highlightAnswerId !== undefined);
  const [image, setImage] = useState<"loading" | "ready" | "failed">(
    imageUrl === null ? "failed" : "loading",
  );
  const [showsWhole, setShowsWhole] = useState(false);

  const targets = results.terms.filter((term) => term.kind === "target");
  const listed = [...targets, ...namedExtras(results.terms)];
  const placed = listed.flatMap((term) => (term.box === null ? [] : [{ term, box: term.box }]));
  const unplacedCount = listed.length - placed.length;
  const linkedTerm = listed.find((term) => term.termId === linkedTermId);

  const stuck = results.realCount === 0 || image === "failed" ? null : stuckTerms(results.terms);
  const isWhole = showsWhole || stuck === null;
  const inView = isWhole ? placed : placed.filter(({ term }) => term.remembered > 0);
  // Selecting a forgotten term in the list outlines its place on the blank page.
  const marked = placed.filter((spot) => inView.includes(spot) || spot.term.termId === linkedTermId);
  const linkedIsBlank = marked.length > inView.length;

  const marks: HighlightBox[] = marked.map(({ term, box }) => ({
    id: term.termId,
    box,
    strength: term.shown === 0 ? 0 : term.remembered / term.shown,
    label:
      term.termId === linkedTermId && term.shown > 0
        ? `${term.remembered} of ${term.shown}`
        : undefined,
  }));

  // Answers come newest first. Drawn oldest first, the newest dot lies on top.
  const glances = results.answers
    .filter((answer) => showSamples || !answer.isSample)
    .map(
      (answer): GlancePoint => ({
        id: answer.answerId,
        x: answer.glance.x,
        y: answer.glance.y,
        tone: answer.answerId === highlightAnswerId ? "own" : answer.isSample ? "sample" : "real",
      }),
    )
    .toReversed();
  const sampleGlanceCount = glances.filter((glance) => glance.tone === "sample").length;
  const realGlanceCount = glances.length - sampleGlanceCount;
  const glanceWords = [
    realGlanceCount > 0
      ? `Each solid dot is where one answer says the eye went first, ${realGlanceCount} in all.`
      : null,
    glances.some((glance) => glance.tone === "own") ? "The ringed dot is yours." : null,
    sampleGlanceCount > 0 ? `Hollow dots are sample answers, ${sampleGlanceCount} in all.` : null,
  ]
    .filter((sentence) => sentence !== null)
    .join(" ");
  // Hiding the samples can leave no dots to draw while the switch is still on.
  const glancesVisible = isWhole && showGlances && glances.length > 0;

  return (
    <figure className="results-page stack stack--tight">
      <Sheet
        pageWidth={results.pageWidth}
        pageHeight={results.pageHeight}
        imageUrl={imageUrl ?? undefined}
        imageAlt="The page as reviewers saw it"
        fit="viewport"
        onImageLoad={() => setImage("ready")}
        onImageError={() => setImage("failed")}
      >
        {image === "ready" && stuck !== null && (
          <BlankPaper boxes={stuck.map((term) => term.box)} isOff={isWhole} />
        )}
        {marks.length > 0 && (
          <HighlightLayer
            boxes={marks}
            description={`Highlighter marks on the terms that were remembered${isWhole ? "" : ", on a page that is otherwise blank"}. The list of terms gives each count.`}
          />
        )}
        {/* A selected term keeps its button, so an answer that blanks the page does not take the focus. */}
        {marked.map(({ term, box }) => (
          <SheetBox key={term.termId} box={box}>
            <button
              type="button"
              className={term.termId === linkedTermId ? "results-spot is-linked" : "results-spot"}
              aria-label={termReadout(term)}
              onPointerEnter={() => onLink(term.termId)}
              onPointerLeave={() => onLink(null)}
              onFocus={() => onLink(term.termId)}
              onBlur={() => onLink(null)}
              onClick={() => onLink(term.termId)}
            />
          </SheetBox>
        ))}
        {glancesVisible && <GlanceDots points={glances} description={glanceWords} />}
      </Sheet>

      <figcaption className="results-caption stack stack--tight">
        {linkedTerm !== undefined ? (
          <p>
            {termReadout(linkedTerm)}
            {linkedIsBlank && " The outline shows where it is on the page."}
          </p>
        ) : results.realCount === 0 ? (
          <p>
            Each outline is a term from the test. The highlighter fills in as answers arrive.
          </p>
        ) : stuck?.length === 0 && !isWhole ? (
          <p>No answer includes any of the terms in full, so the page is blank.</p>
        ) : (
          <p>
            {isWhole ? "Remembered" : "Blank except for what was remembered,"} in{" "}
            <Mark tone="remembered">every answer</Mark> down to{" "}
            <Mark tone="remembered" strength={0.25}>
              a few
            </Mark>
            . {isWhole && "A thin outline means none. "}
            Select a mark to see its count, or read it in the list.
          </p>
        )}
        {glancesVisible && <p>{glanceWords}</p>}
        {unplacedCount > 0 && (
          <p>
            {unplacedCount === 1
              ? "1 term in the list could not be marked on the image."
              : `${unplacedCount} terms in the list could not be marked on the image.`}
          </p>
        )}
        {image === "failed" && (
          <p>The page image did not load. The marks still show where each term is.</p>
        )}
      </figcaption>

      {stuck !== null && (
        <Switch label="Show the whole page" checked={showsWhole} onChange={setShowsWhole} />
      )}
      {isWhole && glances.length > 0 && (
        <Switch
          label="Show where people say they looked first"
          checked={showGlances}
          onChange={setShowGlances}
        />
      )}
    </figure>
  );
}
