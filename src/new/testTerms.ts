// The owner's version of a built test: places on the page, and what may be removed.

import type { TermKind } from "../../shared/score.ts";
import { matchTerms } from "../../shared/terms.ts";
import { asFractions } from "./boxes.ts";
import type { Box, PageSize } from "./boxes.ts";
import { termBox } from "./pageText.ts";
import type { TextLine } from "./pageText.ts";

/** A tested term, or an extra: on the page, not tested, sent so that it is recognised when named. */
export interface SentTerm {
  label: string;
  kind: TermKind;
  asked: boolean; // the job posting asks for it
}

export interface PlacedTerm extends SentTerm {
  /** Fractions of the page. Absent when the term's place is not known. */
  box?: Box;
}

const FEWEST_TARGETS = 4;
const FEWEST_DECOYS = 3;

/** Gives every term that is on the page its box. `lines` is null when only plain text is known. */
export function placeTerms(
  terms: readonly SentTerm[],
  lines: readonly TextLine[] | null,
  page: PageSize,
): PlacedTerm[] {
  return terms.map((term) => {
    const box = lines !== null && term.kind !== "decoy" ? termBox(term.label, lines) : null;
    return box === null ? { ...term } : { ...term, box: asFractions(box, page) };
  });
}

/** The terms the page does not say even when its lines are read as one, so a wrapped term is found. */
export function neverSaid(terms: readonly string[], text: string): string[] {
  const said = matchTerms(terms, text.replaceAll("\n", " "));
  return terms.filter((term) => !said.includes(term));
}

/** Whether the test still works with one term of this kind fewer. */
export function canRemoveOne(terms: readonly SentTerm[], kind: "target" | "decoy"): boolean {
  const count = terms.filter((term) => term.kind === kind).length;
  return count > (kind === "target" ? FEWEST_TARGETS : FEWEST_DECOYS);
}
