import type { ReactNode } from "react";
import { Mark } from "../ui/index.ts";
import { cameUp, isNotReached, revealTone } from "./types.ts";
import type { Reveal, RevealTerm } from "./types.ts";
import { NOT_SCORED, notReachedWords } from "./words.ts";

function fateOf(term: RevealTerm): string {
  if (term.recalled) return "you named it";
  if (term.tapped) return "you picked it from the list";
  if (term.partly) return "you wrote part of it";
  return isNotReached(term) ? "never on your screen" : "missed";
}

const fates = ["you named it", "you picked it from the list", "you wrote part of it", "missed", "never on your screen"];

function Group({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="tally__group">{heading}</h3>
      {children}
    </div>
  );
}

function Rows({ heading, terms }: { heading: string; terms: readonly RevealTerm[] }) {
  if (terms.length === 0) return null;
  const sorted = [...terms].sort((first, second) => fates.indexOf(fateOf(first)) - fates.indexOf(fateOf(second)));
  return (
    <Group heading={heading}>
      <ul className="tally__rows" role="list">
        {sorted.map((term) => (
          <li key={term.termId} className="tally__row">
            {cameUp(term) ? (
              <Mark tone={revealTone(term)}>{term.label}</Mark>
            ) : (
              <span className="look-tally__open">{term.label}</span>
            )}
            <span className="tally__fate">{fateOf(term)}</span>
          </li>
        ))}
      </ul>
    </Group>
  );
}

/** Every tested term and what became of it, as a marked sheet. */
export function Tally({ reveal, saysNotScored }: { reveal: Reveal; saysNotScored: boolean }) {
  const targets = reveal.terms.filter((term) => term.kind === "target");
  const extras = reveal.terms.filter((term) => term.kind === "extra");
  const wrong = reveal.terms.filter((term) => term.kind === "decoy" && cameUp(term));
  const closing = [
    targets.some((term) => term.tapped && !term.recalled) ? "A pick from the list can be a good guess." : null,
    targets.some((term) => fateOf(term) === "you wrote part of it") ? "Only the whole term counts." : null,
    notReachedWords(targets.filter(isNotReached).length),
    saysNotScored ? NOT_SCORED : null,
    "This resume is made up. The person does not exist.",
  ];
  return (
    <div className="look-tally tally on-paper stack">
      <h2>The {targets.length} terms we tested</h2>
      <Rows heading="The job asks for these" terms={targets.filter((term) => term.asked)} />
      <Rows heading="Also on the page" terms={targets.filter((term) => !term.asked)} />
      {extras.length + reveal.printed.length > 0 && (
        <Group heading="Other words you wrote">
          <div className="cluster">
            {extras.map((term) => (
              <span key={term.termId}>
                <Mark tone="untested">{term.label}</Mark>
                {term.asked && <span className="tally__fate"> (asked by the posting)</span>}
              </span>
            ))}
            {reveal.printed.map(({ key, label }) => (
              <Mark key={key} tone="untested">
                {label}
              </Mark>
            ))}
          </div>
        </Group>
      )}
      {wrong.length > 0 && (
        <Group heading="Never on the page">
          <div className="cluster">
            {wrong.map((term) => (
              <Mark key={term.termId} tone="decoy">
                {term.label}
              </Mark>
            ))}
          </div>
        </Group>
      )}
      <p className="tally__fate">{closing.filter((sentence) => sentence !== null).join(" ")}</p>
    </div>
  );
}
