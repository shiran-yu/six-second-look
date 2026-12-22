import { useId, useRef } from "react";
import { TextField, Notice } from "../ui/index.ts";
import type { BuiltTest } from "../../shared/terms.ts";
import { canRemoveOne } from "./testTerms.ts";
import type { PlacedTerm } from "./testTerms.ts";

export interface TestStepProps {
  roleTitle: string;
  onRoleTitle: (title: string) => void;
  built: BuiltTest;
  /** The terms left after the owner's removals. */
  terms: PlacedTerm[];
  removedCount: number;
  onRemove: (label: string) => void;
  onRestore: () => void;
}

interface TermListProps {
  heading: string;
  note: string;
  terms: PlacedTerm[];
  canRemove: boolean;
  onRemove: (label: string) => void;
}

function TermList({ heading, note, terms, canRemove, onRemove }: TermListProps) {
  const headingId = useId();
  const headingElement = useRef<HTMLHeadingElement>(null);

  const remove = (label: string) => {
    onRemove(label);
    // The pressed button goes away with its term.
    headingElement.current?.focus();
  };

  return (
    <div className="stack stack--tight">
      <h3 id={headingId} ref={headingElement} tabIndex={-1}>
        {heading}
      </h3>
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
    </div>
  );
}

export function TestStep({
  roleTitle,
  onRoleTitle,
  built,
  terms,
  removedCount,
  onRemove,
  onRestore,
}: TestStepProps) {
  return (
    <div className="stack">
      <TextField
        label="Job title"
        value={roleTitle}
        onChange={onRoleTitle}
        maxLength={120}
        hint="Taken from the posting. Correct it if it is wrong."
      />
      {built.ok ? (
        <>
          <div className="stack stack--tight">
            <h3>Which job is this page for?</h3>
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
          <div className="split">
            <TermList
              heading="On your page"
              note="Do people remember these?"
              terms={terms.filter((term) => term.kind === "target")}
              canRemove={canRemoveOne(terms, "target")}
              onRemove={onRemove}
            />
            <TermList
              heading="Not on your page"
              note="Mixed in to show who is guessing. Remove one if it does describe you."
              terms={terms.filter((term) => term.kind === "decoy")}
              canRemove={canRemoveOne(terms, "decoy")}
              onRemove={onRemove}
            />
          </div>
          {removedCount > 0 && (
            <p>
              <button type="button" className="test-terms__remove" onClick={onRestore}>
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
