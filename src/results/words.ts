// Turns the counts of a results query into rankings and sentences. No React, no Convex.

import { verdictScript } from "../../shared/score.ts";

export type TermCounts = {
  label: string;
  kind: "target" | "decoy";
  asked: boolean; // the job posting asks for it
  shown: number;
  tapped: number;
  recalled: number;
  sampleShown: number;
  sampleTapped: number;
};

export type Totals = {
  realCount: number;
  summary: {
    roleCorrectRate: number | null;
    callYesRate: number | null;
    score: number | null;
  };
  terms: readonly TermCounts[];
};

// Below this many real answers the view gives counts only and says the numbers are small.
export const FEWEST_ANSWERS_FOR_PERCENTAGES = 5;

export function people(count: number): string {
  return count === 1 ? "1 person" : `${count} people`;
}

// Taps and free recall overlap and the query sends no union, so this is the count that is certain.
export function rememberedCount(term: TermCounts): number {
  return Math.min(term.shown, Math.max(term.tapped, term.recalled));
}

function share(count: number, total: number): number {
  return total === 0 ? 0 : count / total;
}

function rememberedShare(term: TermCounts): number {
  return share(rememberedCount(term), term.shown);
}

/** Terms on the page, most remembered first. */
export function rankedTargets<Term extends TermCounts>(terms: readonly Term[]): Term[] {
  return terms
    .filter((term) => term.kind === "target")
    .sort(
      (first, second) =>
        rememberedShare(second) - rememberedShare(first) ||
        second.recalled - first.recalled ||
        share(second.sampleTapped, second.sampleShown) -
          share(first.sampleTapped, first.sampleShown),
    );
}

/** Terms that were never on the page, most tapped first. */
export function rankedDecoys<Term extends TermCounts>(terms: readonly Term[]): Term[] {
  return terms
    .filter((term) => term.kind === "decoy")
    .sort(
      (first, second) =>
        share(second.tapped, second.shown) - share(first.tapped, first.shown) ||
        share(second.sampleTapped, second.sampleShown) -
          share(first.sampleTapped, first.sampleShown),
    );
}

// The query sends rates. Both are whole counts over realCount, so rounding gives the count back.
function countFromRate(rate: number | null, total: number): number {
  return rate === null ? 0 : Math.round(rate * total);
}

function roleSentence(correct: number, all: number): string {
  if (all === 1) {
    return correct === 1
      ? "1 person has looked, and could name the job."
      : "1 person has looked, and could not name the job.";
  }
  if (correct === 0) return `None of the ${all} people could name the job.`;
  if (correct === all) return `All ${all} people could name the job.`;
  return `${correct} of ${all} people could name the job.`;
}

function termSentence(terms: readonly TermCounts[], all: number): string | null {
  const answered = rankedTargets(terms).filter((term) => term.shown > 0);
  const best = answered[0];
  const worst = answered.at(-1);
  if (best === undefined || worst === undefined) return null;

  // Terms the posting asks for matter most, so they are named first.
  const forgotten = answered
    .filter((term) => rememberedCount(term) === 0)
    .sort((first, second) => Number(second.asked) - Number(first.asked));
  const nobody = all === 1 ? "They did not remember" : "Nobody remembered";
  const [first, second, ...others] = forgotten;

  if (forgotten.length === answered.length) return `${nobody} any of the terms.`;
  if (first !== undefined && second === undefined) return `${nobody} ${first.label}.`;
  if (first !== undefined && second !== undefined) {
    if (others.length === 0) return `${nobody} ${first.label} or ${second.label}.`;
    const rest = others.length === 1 ? "1 other term" : `${others.length} other terms`;
    return `${nobody} ${first.label}, ${second.label} or ${rest}.`;
  }

  if (rememberedShare(worst) === 1) {
    return all === 1 ? "They remembered every term." : "Everyone remembered every term.";
  }
  if (rememberedShare(best) === rememberedShare(worst)) return null;
  return `${best.label} was remembered most, by ${rememberedCount(best)} of ${best.shown}.`;
}

/** The results in one or two sentences, counts only. */
export function headline(totals: Totals): string {
  const all = totals.realCount;
  if (all === 0) return "Nobody has looked yet.";

  const role = roleSentence(countFromRate(totals.summary.roleCorrectRate, all), all);
  const term = termSentence(totals.terms, all);
  return term === null ? role : `${role} ${term}`;
}

export function callSentence(totals: Totals): string | null {
  const all = totals.realCount;
  if (all === 0) return null;

  const yes = countFromRate(totals.summary.callYesRate, all);
  if (all === 1) {
    return yes === 1 ? "They would call." : "They did not say yes to a call.";
  }
  if (yes === 0) return "Nobody said yes to a call.";
  if (yes === all) return `All ${all} would call.`;
  return `${yes} of ${all} would call.`;
}

/** The mean score as a sentence. Null while the numbers are too small for a percentage. */
export function scoreSentence(totals: Totals): string | null {
  const score = totals.summary.score;
  if (score === null || totals.realCount < FEWEST_ANSWERS_FOR_PERCENTAGES) return null;

  const percent = Math.round(score * 100);
  return percent > 0
    ? `With guesses taken out, ${percent} percent of the page stuck.`
    : "Their taps were no better than guessing.";
}

export function lookingNowSentence(count: number): string {
  return count === 1 ? "1 person is looking right now." : `${count} people are looking right now.`;
}

/** One term's numbers, for the line under the page and for the mark's accessible name. */
export function termReadout(term: TermCounts): string {
  if (term.shown === 0) return `${term.label}: no answers yet.`;

  const remembered = `${term.label}: remembered by ${rememberedCount(term)} of ${term.shown}.`;
  if (term.recalled === 0) return remembered;
  return `${remembered} ${people(term.recalled)} named it before seeing the list.`;
}

/** The paragraph that is read aloud. Null until three real people have answered. */
export function verdictFor(totals: Totals): string | null {
  const all = totals.realCount;
  const answered = rankedTargets(totals.terms).filter((term) => term.shown > 0);
  const best = answered[0];
  const bestShare = best === undefined ? 0 : rememberedShare(best);

  const topRemembered = answered
    .filter((term) => rememberedCount(term) > 0)
    .slice(0, 2)
    .map((term) => term.label);
  const topMissed = answered
    .toReversed()
    .filter((term) => rememberedShare(term) < bestShare && !topRemembered.includes(term.label))
    .slice(0, 2)
    .map((term) => term.label);

  return verdictScript(
    {
      realCount: all,
      roleCorrectCount: countFromRate(totals.summary.roleCorrectRate, all),
      callYesCount: countFromRate(totals.summary.callYesRate, all),
      roleCorrectRate: totals.summary.roleCorrectRate,
      callYesRate: totals.summary.callYesRate,
      score: totals.summary.score,
    },
    topRemembered,
    topMissed,
  );
}
