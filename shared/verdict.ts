// Picks what the spoken summary names. The browser reads it aloud and the film speaks it.

import { verdictScript } from "./score.ts";
import type { Summary, TermKind } from "./score.ts";

export type VerdictTerm = {
  label: string;
  kind: TermKind;
  shown: number;
  recalled: number;
  remembered: number; // people who tapped it, named it, or both
  partly: number; // people who only named a part of it
  notReached: number; // people who did neither and never had it on screen
  sampleShown: number;
  sampleTapped: number;
};

export type VerdictTotals = {
  summary: Summary; // real answers only
  terms: readonly VerdictTerm[];
};

function share(count: number, total: number): number {
  return total === 0 ? 0 : count / total;
}

/** The paragraph that is read aloud. Null until three real people have answered. */
export function verdictFor(totals: VerdictTotals): string | null {
  const rememberedShare = (term: VerdictTerm): number => share(term.remembered, term.shown);
  const sampleShare = (term: VerdictTerm): number => share(term.sampleTapped, term.sampleShown);
  const answered = totals.terms
    .filter((term) => term.kind === "target" && term.shown > 0)
    .sort(
      (first, second) =>
        rememberedShare(second) - rememberedShare(first) ||
        second.recalled - first.recalled ||
        sampleShare(second) - sampleShare(first),
    );
  const best = answered[0];
  const bestShare = best === undefined ? 0 : rememberedShare(best);

  const topRemembered = answered
    .filter((term) => term.remembered > 0)
    .slice(0, 2)
    .map((term) => term.label);
  // A term named in part was noticed, so it is not called missed, and neither is a term noticed more.
  const leastInPart = Math.min(
    ...answered.filter((term) => term.partly > 0).map((term) => share(term.remembered + term.partly, term.shown)),
  );
  const topMissed = answered
    .toReversed()
    .filter((term) => rememberedShare(term) < bestShare && !topRemembered.includes(term.label))
    .filter((term) => term.partly === 0 && rememberedShare(term) <= leastInPart)
    // Nobody missed a term that everyone either remembered or never saw.
    .filter((term) => term.notReached === 0 || term.remembered + term.notReached < term.shown)
    .slice(0, 2)
    .map((term) => term.label);

  return verdictScript(totals.summary, topRemembered, topMissed);
}
