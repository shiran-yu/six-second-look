import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { FOLD_HIDE_AT, FOLD_MIN_ANSWERS } from "../../shared/fold.ts";
import { FEWEST_ANSWERS_FOR_REVEAL } from "../look/words.ts";
import { Button, GlanceDots, HighlightLayer, Mark, Sheet, SheetBox } from "../ui/index.ts";
import type { GlancePoint, HighlightBox } from "../ui/index.ts";
import { BlankPaper } from "./BlankPaper.tsx";
import { SavePicture } from "./SavePicture.tsx";
import { Switch } from "./Switch.tsx";
import type { Results, TermResult } from "./types.ts";
import {
  answerers,
  foldSentence,
  memoryReadout,
  namedExtras,
  sampleReadout,
  stuckTerms,
  termRecallTone,
} from "./words.ts";

export interface MarkedPageProps {
  results: Results;
  imageUrl: string | null;
  highlightAnswerId: string | undefined;
  showSamples: boolean;
  /** An example without enough real answers shows on the blank page what the samples remember. */
  blanksSamples: boolean;
  /** Filters marks and counts to terms named from memory before seeing the list. */
  memoryOnly?: boolean;
  onMemoryOnlyChange?: (value: boolean) => void;
  linkedTermId: string | null;
  onLink: (termId: string | null) => void;
  /** Given while the newest answer can be played back and is not open. */
  onPlayLatest: (() => void) | undefined;
}

/**
 * The tested page with a highlighter mark on each term, as strong as it was remembered. Once there
 * are answers it is at first blank, with only the remembered terms written near their places.
 */
export function MarkedPage({
  results,
  imageUrl,
  highlightAnswerId,
  showSamples,
  blanksSamples,
  memoryOnly = false,
  onMemoryOnlyChange,
  linkedTermId,
  onLink,
  onPlayLatest,
}: MarkedPageProps) {
  // A visitor who has just placed a dot sees it at once.
  const [showGlances, setShowGlances] = useState(highlightAnswerId !== undefined);
  const [image, setImage] = useState<"loading" | "ready" | "failed">(
    imageUrl === null ? "failed" : "loading",
  );
  const [showsWhole, setShowsWhole] = useState(false);
  const focusedTermId = useRef<string | null>(null);

  const targets = results.terms.filter((term) => term.kind === "target");
  const listed = [...targets, ...namedExtras(results.terms)];
  const placed = listed.flatMap((term) => (term.box === null ? [] : [{ term, box: term.box }]));
  const unplacedCount = listed.length - placed.length;
  const linkedTerm = listed.find((term) => term.termId === linkedTermId);

  // One or two answers do not blank an example. An owner sees what stuck from the first one on.
  const fewestToBlank = results.kind === "demo" ? FEWEST_ANSWERS_FOR_REVEAL : 1;
  // What a real person remembered stays yellow among the grey samples.
  const isFromSamples = (term: TermResult) => blanksSamples && term.remembered === 0 && term.sampleTapped > 0;
  const hasListPicks =
    !blanksSamples && results.realCount > 0 && listed.some((term) => term.remembered > term.recalled);
  const activeMemoryOnly = memoryOnly && hasListPicks;
  const counted = results.terms.map((term) =>
    isFromSamples(term)
      ? { ...term, remembered: term.sampleTapped, shown: term.sampleShown }
      : activeMemoryOnly
        ? { ...term, remembered: term.recalled }
        : term,
  );
  const stuck =
    (results.realCount < fewestToBlank && !blanksSamples) || image === "failed" ? null : stuckTerms(counted);
  const isWhole = showsWhole || stuck === null;
  const samplesOnly = new Set(results.terms.filter(isFromSamples).map(({ termId }) => termId));
  const readout = (term: TermResult) =>
    !isWhole && samplesOnly.has(term.termId) ? sampleReadout(term) : memoryReadout(term, activeMemoryOnly);
  const isWritten = ({ term }: { term: TermResult }) =>
    stuck !== null && stuck.some(({ termId }) => termId === term.termId);
  const inView = isWhole ? placed : placed.filter(isWritten);
  // Selecting a forgotten term in the list outlines its place on the blank page.
  const linkedBlanks = placed.filter(
    (spot) => spot.term.termId === linkedTermId && !inView.includes(spot),
  );

  const shownCountOf = (term: TermResult) => (activeMemoryOnly ? term.recalled : term.remembered);
  const countOf = (term: TermResult) =>
    term.termId === linkedTermId && term.shown > 0
      ? `${shownCountOf(term)} of ${term.shown}`
      : undefined;
  const markOf = ({ term, box }: (typeof placed)[number]): HighlightBox => ({
    id: term.termId,
    box,
    strength: term.shown === 0 ? 0 : shownCountOf(term) / term.shown,
    tone: !activeMemoryOnly && termRecallTone(term) === "picked" ? "picked" : "remembered",
    label: countOf(term),
  });
  // The same button lies over a mark on the whole page and holds a term on the blank one.
  const termButton = (term: TermResult, className: string, written?: ReactNode) => (
    <button
      type="button"
      // An answer that blanks the page moves the term, and the focus goes with it.
      ref={(button) => {
        if (focusedTermId.current === term.termId) button?.focus({ preventScroll: true });
      }}
      className={term.termId === linkedTermId ? `${className} is-linked` : className}
      aria-label={readout(term)}
      onPointerOver={() => onLink(term.termId)} // as in TermLists.tsx
      onPointerLeave={() => onLink(null)}
      onFocus={() => {
        focusedTermId.current = term.termId;
        onLink(term.termId);
      }}
      onBlur={() => {
        focusedTermId.current = null;
        onLink(null);
      }}
      onClick={() => onLink(term.termId)}
    >
      {written}
    </button>
  );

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
  const hasRecalled = placed.some(({ term }) => term.recalled > 0);
  const hasPickedOnly = !activeMemoryOnly && placed.some(({ term }) => termRecallTone(term) === "picked");
  const inPicture = placed.filter(({ term }) => shownCountOf(term) > 0);
  const pictureHasPicked =
    !activeMemoryOnly && inPicture.some(({ term }) => termRecallTone(term) === "picked");
  const glancesVisible = isWhole && showGlances && glances.length > 0;
  const onPageTerms = results.terms.filter((term) => term.kind !== "decoy");
  const shownFold =
    results.fold !== null &&
    results.fold.measuredCount >= FOLD_MIN_ANSWERS &&
    results.fold.medianBottom < FOLD_HIDE_AT
      ? results.fold
      : null;
  const foldWords = foldSentence(shownFold, onPageTerms, results.kind);
  const foldPlacement = (() => {
    if (shownFold === null) return { below: false, alignLeft: false };
    const y = shownFold.medianBottom;
    const visibleBoxes = [...inView, ...linkedBlanks].map((spot) => spot.box);
    const overlaps = (top: number, bottom: number, left: number, right: number) =>
      visibleBoxes.some((box) => {
        const markRight = isWhole
          ? box.x + box.width
          : Math.min(1, Math.max(box.x + box.width, box.x + 0.35));
        const markBottom = isWhole
          ? box.y + box.height
          : Math.min(1, Math.max(box.y + box.height, box.y + 0.06));
        return box.y < bottom && markBottom > top && box.x < right && markRight > left;
      });
    const canAbove = y >= 0.1;
    const canBelow = y <= 0.9;
    const candidates = [
      ...(canAbove
        ? [
            { below: false, alignLeft: false },
            { below: false, alignLeft: true },
          ]
        : []),
      ...(canBelow
        ? [
            { below: true, alignLeft: false },
            { below: true, alignLeft: true },
          ]
        : []),
    ];
    for (const candidate of candidates) {
      const top = candidate.below ? y : y - 0.07;
      const bottom = candidate.below ? y + 0.07 : y;
      const left = candidate.alignLeft ? 0 : 0.52;
      const right = candidate.alignLeft ? 0.48 : 1;
      if (!overlaps(top, bottom, left, right)) return candidate;
    }
    return { below: !canAbove, alignLeft: false };
  })();
  const highlightDescription = activeMemoryOnly
    ? "Yellow marks on terms named from memory. The list of terms gives each count."
    : hasPickedOnly
      ? "Solid yellow marks on terms named from memory, dashed tint on terms picked from the list only. The list of terms gives each count."
      : "Highlighter marks on the terms that were remembered. The list of terms gives each count.";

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
        {/* On the blank page these lie under the paper. */}
        {inView.length > 0 && (
          <div aria-hidden={!isWhole}>
            <HighlightLayer
              boxes={inView.map((spot) => (isWhole ? markOf(spot) : { ...markOf(spot), label: undefined }))}
              description={highlightDescription}
            />
          </div>
        )}
        {image === "ready" && stuck !== null && (
          <BlankPaper
            terms={stuck.map((term) => ({
              id: term.termId,
              label: term.label,
              box: term.box,
              strength: term.remembered / term.shown,
              tone: samplesOnly.has(term.termId)
                ? "sample"
                : !activeMemoryOnly && termRecallTone(term) === "picked"
                  ? "picked"
                  : "remembered",
              note: term.termId === linkedTermId ? `${term.remembered} of ${term.shown}` : undefined,
            }))}
            pageWidth={results.pageWidth}
            pageHeight={results.pageHeight}
            isOff={isWhole}
            ariaLabel={
              activeMemoryOnly
                ? "The page, blank except for the terms named from memory"
                : undefined
            }
            renderLabel={({ id }, written) => {
              const term = listed.find(({ termId }) => termId === id);
              return term === undefined ? written : termButton(term, "results-label", written);
            }}
          />
        )}
        {linkedBlanks.length > 0 && (
          <HighlightLayer
            boxes={linkedBlanks.map((spot) => ({ ...markOf(spot), label: undefined }))}
            description="An outline where the selected term is on the page."
          />
        )}
        {(isWhole ? placed : linkedBlanks).map(({ term, box }) => (
          <SheetBox key={term.termId} box={box}>
            {termButton(term, "results-spot")}
          </SheetBox>
        ))}
        {shownFold !== null && (
          <div
            className={`results-fold${foldPlacement.below ? " results-fold--below" : ""}${foldPlacement.alignLeft ? " results-fold--left" : ""}`}
            style={{ top: `${shownFold.medianBottom * 100}%` }}
            aria-hidden="true"
          >
            <span className="results-fold__label">Half stopped here (6s)</span>
          </div>
        )}
        {glancesVisible && <GlanceDots points={glances} description={glanceWords} />}
      </Sheet>

      {(stuck !== null || (hasListPicks && onMemoryOnlyChange !== undefined) || (isWhole && glances.length > 0)) && (
        <div className="cluster sheet-controls">
          {stuck !== null && (
            <Switch label="Show the whole page" checked={showsWhole} onChange={setShowsWhole} />
          )}
          {hasListPicks && onMemoryOnlyChange !== undefined && (
            <Switch
              label="Named from memory only"
              checked={activeMemoryOnly}
              onChange={onMemoryOnlyChange}
            />
          )}
          {results.kind === "user" && stuck !== null && inPicture.length > 0 && (
            <SavePicture
              picture={{
                heading: `${answerers(inPicture[0]?.term.shown ?? 0, "user")} saw a resume for six seconds. ${
                  activeMemoryOnly ? "This is what they named from memory." : "This is what stuck."
                }`,
                foot:
                  activeMemoryOnly || !pictureHasPicked
                    ? "Named from memory after the look."
                    : "After a six-second look.",
                terms: inPicture.map(({ term, box }) => ({
                  id: term.termId,
                  label: term.label,
                  box,
                  strength: shownCountOf(term) / term.shown,
                  tone: activeMemoryOnly || term.recalled > 0 ? "remembered" : "picked",
                  note: `${shownCountOf(term)} of ${term.shown}`,
                })),
                pageWidth: results.pageWidth,
                pageHeight: results.pageHeight,
              }}
            />
          )}
          {onPlayLatest !== undefined && (
            <Button variant="quiet" onClick={onPlayLatest}>
              Play back the latest answer
            </Button>
          )}
          {isWhole && glances.length > 0 && (
            <Switch
              label="Show where people say they looked first"
              checked={showGlances}
              onChange={setShowGlances}
            />
          )}
        </div>
      )}

      <figcaption className="results-caption stack stack--tight">
        {linkedTerm !== undefined ? (
          <p>
            {readout(linkedTerm)}
            {linkedBlanks.length > 0 && " The outline shows where it is on the page."}
          </p>
        ) : blanksSamples && !isWhole ? (
          <p>
            What you get back: the page, blank except for what stuck. Grey is from the samples,
            {hasPickedOnly
              ? " solid yellow is named from memory, and dashed tint is picked from the list."
              : " yellow from real answers."}
          </p>
        ) : results.realCount === 0 ? (
          <p>
            Each outline is a term from the test. Once people have answered, the page goes blank
            except for what was remembered.
          </p>
        ) : stuck?.length === 0 && !isWhole ? (
          <p>
            {activeMemoryOnly
              ? results.kind === "demo"
                ? "No answer named any of the terms before seeing the list, so the page is blank."
                : "Nobody named any of the terms before seeing the list, so the page is blank."
              : "No answer includes any of the terms in full, so the page is blank."}
          </p>
        ) : hasPickedOnly && hasRecalled ? (
          <p>
            <Mark tone="remembered">Solid yellow</Mark>: named from memory.{" "}
            <Mark tone="picked">Dashed tint</Mark>: picked from the list only.
            {isWhole
              ? " A thin outline means neither. Select a mark to see its count."
              : " Select a term to see its count."}
          </p>
        ) : hasPickedOnly ? (
          <p>
            <Mark tone="picked">Dashed tint</Mark>: picked from the list only (none named from
            memory).
            {isWhole
              ? " A thin outline means none. Select a mark to see its count."
              : " Select a term to see its count."}
          </p>
        ) : (
          <p>
            {isWhole
              ? activeMemoryOnly
                ? "Named from memory"
                : "Remembered"
              : activeMemoryOnly
                ? "Only what was named from memory,"
                : "Only what was remembered,"}{" "}
            in <Mark tone="remembered">every answer</Mark> down to{" "}
            <Mark tone="remembered" strength={0.25}>
              a few
            </Mark>
            {isWhole
              ? ". A thin outline means none. Select a mark to see its count, or read it in the list."
              : ". Select a term to see its count."}
          </p>
        )}
        {glancesVisible && <p>{glanceWords}</p>}
        {foldWords !== null && <p className="results-fold-note">{foldWords}</p>}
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
    </figure>
  );
}
