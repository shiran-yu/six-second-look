// Pairs the tested terms of two versions of a page.

import type { TermKind } from "./score.ts";
import { oneOf } from "./terms.ts";

// A side is null when that version did not test the term. The two kinds differ when a term was
// absent from one page and is on the other.
export type TermPair<Term> = { before: Term | null; now: Term | null };

// Pairs a term however the two pages write it: this version's terms in their order, then those only
// the version before tested. Extras are not tested, so they are left out.
export function pairTerms<Term extends { label: string; kind: TermKind }>(
  before: readonly Term[],
  now: readonly Term[],
): TermPair<Term>[] {
  const onlyBefore = before.filter((term) => term.kind !== "extra");
  const inThisVersion = now
    .filter((term) => term.kind !== "extra")
    .map((term) => {
      const isSame = oneOf([term.label]);
      const at = onlyBefore.findIndex((other) => isSame(other.label));
      return { before: at === -1 ? null : onlyBefore.splice(at, 1)[0]!, now: term };
    });
  return [...inThisVersion, ...onlyBefore.map((term) => ({ before: term, now: null }))];
}

// Whether two titles name the same job, so that naming it is the same question.
export function isSameJob(one: string, other: string): boolean {
  return oneOf([one])(other);
}
