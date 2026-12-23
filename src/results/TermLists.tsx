import { Meter } from "../ui/index.ts";
import type { Results } from "./types.ts";
import { namedExtras, rankedDecoys, rankedTargets, termNote } from "./words.ts";

interface TermMetersProps {
  label: string;
  tone: "remembered" | "decoy";
  count: number;
  total: number;
  note: string | undefined;
  sampleCount: number;
  sampleTotal: number;
  showSamples: boolean;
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
}: TermMetersProps) {
  const sampleVisible = showSamples && sampleTotal > 0;
  return (
    <>
      {total > 0 && <Meter label={label} count={count} total={total} tone={tone} note={note} />}
      {sampleVisible && (
        <Meter label={label} count={sampleCount} total={sampleTotal} tone="sample" note="sample" />
      )}
      {total === 0 && !sampleVisible && (
        <p className="results-term__waiting">
          {label} <span className="muted">no answers yet</span>
        </p>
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
  linkedTermId: string | null;
  onLink: (termId: string | null) => void;
}

export function TermLists({ results, showSamples, linkedTermId, onLink }: TermListsProps) {
  const targets = rankedTargets(results.terms);
  const decoys = rankedDecoys(results.terms);
  const extras = namedExtras(results.terms);
  const someNotReached = targets.some((term) => term.notReached > 0);
  const someInPart = targets.some((term) => term.partly > 0);
  const page = results.kind === "demo" ? "this page" : "your page";
  const posting = results.posting;
  const postingName =
    posting === null ? "" : [posting.title, posting.employer].filter(Boolean).join(", ");
  const postingAddress = posting === null ? null : webAddress(posting.url);

  // Before the first answer this is all the owner can learn here.
  const missingComesFirst = results.kind === "user" && results.realCount === 0;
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
      {(postingName !== "" || postingAddress !== null) && (
        <p className="muted">
          {postingName !== "" && `The posting: ${postingName}. `}
          {postingAddress !== null && (
            <a href={postingAddress} target="_blank" rel="noreferrer">
              Open the posting
            </a>
          )}
        </p>
      )}
    </section>
  );

  return (
    <>
      {missingComesFirst && missing}

      <section className="stack">
        <h3>What was remembered</h3>
        <p className="muted">
          Terms from {page}, most remembered first. A term counts when it was named from memory or
          picked from a list afterwards. Named from memory says more, because a pick can be a good
          guess.
          {someInPart && " Naming only a part of a term does not count as naming it."}
          {someNotReached &&
            " Some terms were never on someone's screen. The score still counts them as not remembered."}
        </p>
        <ol className="results-terms" role="list">
          {targets.map((term) => (
            <li
              key={term.termId}
              className={term.termId === linkedTermId ? "results-term is-linked" : "results-term"}
              onPointerEnter={() => onLink(term.termId)}
              onPointerLeave={() => onLink(null)}
            >
              <TermMeters
                label={term.label}
                tone="remembered"
                count={term.remembered}
                total={term.shown}
                note={termNote(term)}
                sampleCount={term.sampleTapped}
                sampleTotal={term.sampleShown}
                showSamples={showSamples}
              />
            </li>
          ))}
        </ol>
      </section>

      {extras.length > 0 && (
        <section className="stack">
          <h3>Named without help</h3>
          <p className="muted">
            Also on {page}, but not among the terms we tested. These were named from memory. They are
            not part of the score.
          </p>
          <ul className="results-terms" role="list">
            {extras.map((term) => (
              <li
                key={term.termId}
                className={term.termId === linkedTermId ? "results-term is-linked" : "results-term"}
                onPointerEnter={() => onLink(term.termId)}
                onPointerLeave={() => onLink(null)}
              >
                <Meter
                  label={term.label}
                  count={term.recalled}
                  total={term.shown}
                  note={termNote(term)}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {decoys.length > 0 && (
        <section className="stack">
          <h3>Never on the page</h3>
          <p className="muted">
            These terms were mixed into the list, and {page} does not say them. Tapping or naming one
            is a wrong pick. Few wrong picks rule out careless tapping, not clever guessing. Trust
            most what was named from memory.
          </p>
          <ul className="results-terms" role="list">
            {decoys.map((term) => (
              <li key={term.termId} className="results-term">
                <TermMeters
                  label={term.label}
                  tone="decoy"
                  count={term.remembered}
                  total={term.shown}
                  note={termNote(term)}
                  sampleCount={term.sampleTapped}
                  sampleTotal={term.sampleShown}
                  showSamples={showSamples}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {!missingComesFirst && missing}
    </>
  );
}
