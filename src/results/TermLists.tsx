import { Meter } from "../ui/index.ts";
import type { Results } from "./types.ts";
import { namedExtras, rankedDecoys, rankedTargets, termNote, wrongPicksWords } from "./words.ts";
import type { TermCounts } from "./words.ts";

interface TermMetersProps {
  label: string;
  tone: "remembered" | "decoy";
  count: number;
  total: number;
  note: string | undefined;
  sampleCount: number;
  sampleTotal: number;
  showSamples: boolean;
  isPreview: boolean;
}

// Real answers and samples get a strip each, so the two counts are never added together.
function TermMeters({
  label,
  tone,
  count,
  total,
  note,
  sampleCount,
  sampleTotal,
  showSamples,
  isPreview,
}: TermMetersProps) {
  const sampleVisible = showSamples && sampleTotal > 0;
  // An example with one or two answers would show a row of zeros.
  const realVisible = total > 0 && (count > 0 || !isPreview || !sampleVisible);
  return (
    <>
      {realVisible && <Meter label={label} count={count} total={total} tone={tone} note={note} />}
      {sampleVisible && (
        <Meter label={label} count={sampleCount} total={sampleTotal} tone="sample" note="sample" />
      )}
      {total === 0 && !sampleVisible && (
        <p className="results-term__waiting">{label}</p>
      )}
    </>
  );
}

// Only a link a browser opens as a web page is shown as a link.
function webAddress(url: string | null | undefined): string | null {
  return url != null && /^https?:\/\//i.test(url) ? url : null;
}

export interface TermListsProps {
  results: Results;
  showSamples: boolean;
  /** An example that is there to show what results look like. */
  isPreview: boolean;
  /** Filters target counts and meters to terms named from memory before seeing the list. */
  memoryOnly?: boolean;
  linkedTermId: string | null;
  onLink: (termId: string | null) => void;
}

function memoryOnlyNote(term: TermCounts): string | undefined {
  const notes: string[] = [];
  const pickedOnly = term.remembered - term.recalled;
  if (pickedOnly > 0) {
    notes.push(`${pickedOnly} ${term.recalled > 0 ? "more " : ""}picked from the list`);
  }
  if (term.partly > 0) {
    notes.push(`${term.partly} ${term.remembered > 0 ? "more " : ""}named part of it`);
  }
  if (term.notReached > 0) {
    notes.push(`${term.notReached} of ${term.shown} never scrolled this far`);
  }
  return notes.length === 0 ? undefined : notes.join(", ");
}

export function TermLists({
  results,
  showSamples,
  isPreview,
  memoryOnly = false,
  linkedTermId,
  onLink,
}: TermListsProps) {
  const targets = memoryOnly
    ? [...rankedTargets(results.terms)].sort(
        (first, second) =>
          (second.shown === 0 ? 0 : second.recalled / second.shown) -
            (first.shown === 0 ? 0 : first.recalled / first.shown) ||
          second.remembered - first.remembered,
      )
    : rankedTargets(results.terms);
  const decoys = rankedDecoys(results.terms);
  const extras = namedExtras(results.terms);
  const someNotReached = targets.some((term) => term.notReached > 0);
  const someInPart = targets.some((term) => term.partly > 0);
  const page = results.kind === "demo" ? "this page" : "your page";
  const posting = results.posting;
  const postingName =
    posting === null ? "" : [posting.title, posting.employer].filter(Boolean).join(", ");
  const postingAddress = posting === null ? null : webAddress(posting.url);

  const groups = [
    { heading: "The job asks for these", terms: targets.filter((term) => term.asked) },
    { heading: `Also on ${page === "this page" ? "the page" : page}`, terms: targets.filter((term) => !term.asked) },
  ].filter(({ terms }) => terms.length > 0);
  const hasAnswers = results.realCount > 0 || (showSamples && results.sampleCount > 0);
  const linkedRow = (termId: string) => ({
    className: termId === linkedTermId ? "results-term is-linked" : "results-term",
    // Not onPointerEnter: Firefox misses it when the page has moved under a resting mouse.
    onPointerOver: () => onLink(termId),
    onPointerLeave: () => onLink(null),
  });
  const meterOf = (term: TermCounts, countsMemoryOnly = false) => ({
    label: term.label,
    count: countsMemoryOnly ? term.recalled : term.remembered,
    total: term.shown,
    note: countsMemoryOnly ? memoryOnlyNote(term) : termNote(term),
    sampleCount: term.sampleTapped,
    sampleTotal: term.sampleShown,
    showSamples,
    isPreview,
  });

  // Before the first answer this is all the owner can learn here.
  const missingComesFirst = results.kind === "user" && results.realCount === 0;
  const source = (postingName !== "" || postingAddress !== null) && (
    <p className="muted">
      {postingName !== "" && `The posting: ${postingName}. `}
      {postingAddress !== null && (
        <a href={postingAddress} target="_blank" rel="noreferrer">
          Open the posting
        </a>
      )}
    </p>
  );
  const sourceIsAbove = missingComesFirst && results.missingTerms.length > 0;
  const missing = results.missingTerms.length > 0 && (
    <section className="stack">
      <h3>The posting asks for these and we did not find them on {page}</h3>
      {results.kind === "user" && (
        <p className="muted">If one of these is true of you, use the posting's own words for it.</p>
      )}
      <ul className="results-missing cluster" role="list">
        {results.missingTerms.map((term) => (
          <li key={term}>{term}</li>
        ))}
      </ul>
      {sourceIsAbove && source}
    </section>
  );

  return (
    <>
      {missingComesFirst && missing}

      <section className="tally on-paper stack">
        <h3>
          {!hasAnswers
            ? "The terms we test"
            : memoryOnly
              ? "Named from memory"
              : "What was remembered"}
        </h3>
        {!sourceIsAbove && source}
        {hasAnswers && (
          <p className="tally__fate">
            {memoryOnly
              ? "Only terms named before seeing the list are counted here."
              : "A pick from the list can be a good guess."}
            {someInPart && " A term named only in part does not count."}
            {someNotReached &&
              " A term that was never on someone's screen counts as not remembered."}
            {!memoryOnly &&
              isPreview &&
              showSamples &&
              results.realCount > 0 &&
              " Where a term has no yellow strip, no real answer remembered it."}
          </p>
        )}
        {groups.map(({ heading, terms }) => (
          <div key={heading}>
            <h4 className="tally__group">{heading}</h4>
            <ol className="results-terms" role="list">
              {terms.map((term) => (
                <li key={term.termId} {...linkedRow(term.termId)}>
                  <TermMeters {...meterOf(term, memoryOnly)} tone="remembered" />
                </li>
              ))}
            </ol>
          </div>
        ))}
        {extras.length > 0 && (
          <div>
            <h4 className="tally__group">Named without help</h4>
            <p className="tally__fate">Not tested, so not in the score.</p>
            <ul className="results-terms" role="list">
              {extras.map((term) => (
                <li key={term.termId} {...linkedRow(term.termId)}>
                  <Meter label={term.label} count={term.recalled} total={term.shown} note={termNote(term)} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {decoys.length > 0 && (
        <details className="results-by-term">
          <summary>{wrongPicksWords(decoys, results.realCount, results.kind)}</summary>
          <p className="muted">
            We mixed these into the list, and {page} does not say them. Few picks here rule out
            careless tapping, not clever guessing.
          </p>
          <ul className="results-terms" role="list">
            {decoys.map((term) => (
              <li key={term.termId} className="results-term">
                <TermMeters {...meterOf(term)} tone="decoy" />
              </li>
            ))}
          </ul>
        </details>
      )}

      {!missingComesFirst && missing}
    </>
  );
}
