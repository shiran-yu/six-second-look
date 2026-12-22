// The owner's version of a built test: places on the page, and what may be removed.

import type { TestTerm } from "../../shared/terms.ts";
import { asFractions } from "./boxes.ts";
import type { Box, PageSize } from "./boxes.ts";
import { termBox } from "./pageText.ts";
import type { TextLine } from "./pageText.ts";

export interface PlacedTerm extends TestTerm {
  /** Fractions of the page. Absent when the term's place is not known. */
  box?: Box;
}

const FEWEST_TARGETS = 4;
const FEWEST_DECOYS = 3;

/** Gives every term that is on the page its box. `lines` is null when only plain text is known. */
export function placeTerms(
  terms: readonly TestTerm[],
  lines: readonly TextLine[] | null,
  page: PageSize,
): PlacedTerm[] {
  return terms.map((term) => {
    const box = lines !== null && term.kind === "target" ? termBox(term.label, lines) : null;
    return box === null ? { ...term } : { ...term, box: asFractions(box, page) };
  });
}

/** Whether the test still works with one term of this kind fewer. */
export function canRemoveOne(terms: readonly TestTerm[], kind: TestTerm["kind"]): boolean {
  const count = terms.filter((term) => term.kind === kind).length;
  return count > (kind === "target" ? FEWEST_TARGETS : FEWEST_DECOYS);
}
