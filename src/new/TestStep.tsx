import { useId, useRef } from "react";
import { TextField, Notice } from "../ui/index.ts";
import type { BuiltTest } from "../../shared/terms.ts";
import { canRemoveOne, changesSince } from "./testTerms.ts";
import type { ComparableTest, PlacedTerm } from "./testTerms.ts";

export interface TestStepProps {
  roleTitle: string;
  onRoleTitle: (title: string) => void;
  built: BuiltTest;
  /** The terms left after the owner's removals. */
  terms: PlacedTerm[];
  /** The test of the version before. Null on a first version. */
  earlier: ComparableTest | null;
  titleWasKept: boolean;
  /** The words were pasted, so nothing has compared them with the black boxes. */
  textWasPasted: boolean;
  removedCount: number;
  onRemove: (label: string) => void;
  onRestore: () => void;
}

const SAID_IN_OTHER_WORDS =
  " Remove any that your page says in other words, because a reader who recognises it would be counted as guessing.";

function untestedWords(count: number): string {
  if (count === 0) return "No other terms from your page are sent";
  return `${count} more ${count === 1 ? "term" : "terms"} from your page ${count === 1 ? "is" : "are"} sent but not tested`;
}

interface TermListProps {
  heading: string;
  note: string;
  terms: PlacedTerm[];
  /** Takes the place of the note and the list once every term is removed. */
  whenEmpty?: string;
  canRemove: boolean;
  /** Shown in place of the buttons when no more can be removed. */
  limit?: string;
  onRemove: (label: string) => void;
}

function TermList({ heading, note, terms, whenEmpty, canRemove, limit, onRemove }: TermListProps) {
  const headingId = useId();
  const headingElement = useRef<HTMLHeadingElement>(null);

  const remove = (label: string) => {
    onRemove(label);
    // The pressed button goes away with its term.
    headingElement.current?.focus();
  };

  const title = (
    <h3 id={headingId} ref={headingElement} tabIndex={-1}>
      {heading}
    </h3>
  );
  if (terms.length === 0) {
    return (
      <div className="stack stack--tight">
        {title}
        <p className="muted">{whenEmpty}</p>
      </div>
    );
  }

  return (
    <div className="stack stack--tight">
      {title}
      <p className="muted">{note}</p>
      <ul className="test-terms" aria-labelledby={headingId}>
        {terms.map((term) => (
          <li key={term.label} className="test-terms__row">
            <span>
              {term.label}
              {term.asked && <span className="muted"> (asked by the posting)</span>}
            </span>
            {canRemove && (
              <button
                type="button"
                className="test-terms__remove"
                aria-label={`Remove ${term.label}`}
                onClick={() => remove(term.label)}
              >
                Remove
              </button>
            )}
          </li>
        ))}
      </ul>
      {!canRemove && <p className="muted">{limit}</p>}
    </div>
  );
}

export function TestStep({
  roleTitle,
  onRoleTitle,
  built,
  terms,
  earlier,
  titleWasKept,
  textWasPasted,
  removedCount,
  onRemove,
  onRestore,
}: TestStepProps) {
  const rolesHeading = useRef<HTMLHeadingElement>(null);
  const restore = () => {
    onRestore();
    // The pressed button goes away once nothing is removed.
    rolesHeading.current?.focus();
  };
  const canRemoveTarget = canRemoveOne(terms, "target");
  const canRemoveDecoy = canRemoveOne(terms, "decoy");
  const swap = removedCount > 0 ? " To swap one, put the removed terms back." : "";
  const rightJob = built.ok ? (built.roleOptions[built.roleAnswer] ?? "") : "";
  const changes = earlier === null ? [] : changesSince(earlier, { roleTitle: rightJob, terms });

  return (
    <div className="stack">
      <TextField
        label="Job title"
        value={roleTitle}
        onChange={onRoleTitle}
        maxLength={120}
        hint={`${titleWasKept ? "Kept from the version before." : "Taken from the posting."} Correct it if it is wrong.`}
      />
      {built.ok ? (
        <>
          <div className="stack stack--tight">
            <h3 ref={rolesHeading} tabIndex={-1}>
              Which job is this page for?
            </h3>
            <p className="muted">After the six seconds, people pick one of these.</p>
            <ol className="test-roles">
              {built.roleOptions.map((role, index) => (
                <li key={role}>
                  {role}
                  {index === built.roleAnswer && <strong> (right answer)</strong>}
                </li>
              ))}
            </ol>
          </div>
          {textWasPasted && (
            <Notice title="Remove any term that you covered on the page">
              The text you pasted is not compared with the black boxes, and people will see the
              tested terms. If a term cannot be removed here, take it out of the text in step 2.
            </Notice>
          )}
          {changes.length > 0 && (
            <Notice title="Not the same as in the version before">{changes.join(" ")}</Notice>
          )}
          <div className="split">
            <TermList
              heading="On your page"
              note="Do people remember these?"
              terms={terms.filter((term) => term.kind === "target")}
              canRemove={canRemoveTarget}
              limit={`The test needs at least four of these.${swap}`}
              onRemove={onRemove}
            />
            <TermList
              heading="Not on your page"
              note={`Mixed in to catch careless tapping.${canRemoveDecoy ? SAID_IN_OTHER_WORDS : ""}`}
              terms={terms.filter((term) => term.kind === "decoy")}
              canRemove={canRemoveDecoy}
              limit={`The test needs at least three of these.${swap}`}
              onRemove={onRemove}
            />
          </div>
          {built.extras.length > 0 && (
            <details className="test-untested">
              <summary>{untestedWords(terms.filter((term) => term.kind === "extra").length)}</summary>
              <TermList
                heading="Also on your page, not tested"
                note="Sent too, so that your results can show it when someone names one from memory. Nobody is asked about these, and they do not count in the score."
                terms={terms.filter((term) => term.kind === "extra")}
                whenEmpty="You removed all of these, so none will be sent."
                canRemove
                onRemove={onRemove}
              />
            </details>
          )}
          {removedCount > 0 && (
            <p>
              <button type="button" className="test-terms__remove" onClick={restore}>
                Put back removed terms
              </button>
            </p>
          )}
        </>
      ) : (
        <Notice tone="problem">{built.error}</Notice>
      )}
    </div>
  );
}
