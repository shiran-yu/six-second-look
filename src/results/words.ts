// Turns the counts of a results query into rankings and sentences. No React, no Convex.

import type { Summary } from "../../shared/score.ts";

export type TermCounts = {
  label: string;
  kind: "target" | "decoy";
  asked: boolean; // the job posting asks for it
  shown: number;
  tapped: number;
  recalled: number;
  remembered: number; // tapped, named, or both
  sampleShown: number;
  sampleTapped: number;
};

export type PageKind = "demo" | "user";

export type Totals = {
  kind: PageKind;
  summary: Summary; // real answers only
  terms: readonly TermCounts[];
};

// Below this many real answers the view gives counts only and says the numbers are small.
export const FEWEST_ANSWERS_FOR_PERCENTAGES = 5;

/** "3 people", or "3 answers" on a demo, where one person can answer from two browsers. */
export function answerers(count: number, kind: PageKind): string {
  if (kind === "demo") return count === 1 ? "1 answer" : `${count} answers`;
  return count === 1 ? "1 person" : `${count} people`;
}

function share(count: number, total: number): number {
  return total === 0 ? 0 : count / total;
}

function rememberedShare(term: TermCounts): number {
  return share(term.remembered, term.shown);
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

function everyone(all: number, kind: PageKind): string {
  return all === 2 ? `Both ${kind === "demo" ? "answers" : "people"}` : `All ${answerers(all, kind)}`;
}

function roleSentence(correct: number, all: number, kind: PageKind): string {
  if (kind === "demo") {
    if (all === 1) return `The only answer so far names the ${correct === 1 ? "right" : "wrong"} job.`;
    if (correct === 0) return `None of the ${all} answers names the right job.`;
    if (correct === all) return `${everyone(all, kind)} name the right job.`;
    return `${correct} of ${all} answers ${correct === 1 ? "names" : "name"} the right job.`;
  }
  if (all === 1) {
    return correct === 1
      ? "1 person has looked, and could name the job."
      : "1 person has looked, and could not name the job.";
  }
  if (correct === 0) return `None of the ${all} people could name the job.`;
  if (correct === all) return `${everyone(all, kind)} could name the job.`;
  return `${correct} of ${all} people could name the job.`;
}

function nobodyRemembered(all: number, kind: PageKind): string {
  if (kind === "demo") return all === 1 ? "It does not include" : "No answer includes";
  return all === 1 ? "They did not remember" : "Nobody remembered";
}

function everythingRemembered(all: number, kind: PageKind): string {
  if (kind === "demo") {
    return all === 1 ? "It includes every term." : "Every answer includes every term.";
  }
  return all === 1 ? "They remembered every term." : "Everyone remembered every term.";
}

function termSentence(terms: readonly TermCounts[], all: number, kind: PageKind): string | null {
  const answered = rankedTargets(terms).filter((term) => term.shown > 0);
  const best = answered[0];
  const worst = answered.at(-1);
  if (best === undefined || worst === undefined) return null;

  // Terms the posting asks for matter most, so they are named first.
  const forgotten = answered
    .filter((term) => term.remembered === 0)
    .sort((first, second) => Number(second.asked) - Number(first.asked));
  const nobody = nobodyRemembered(all, kind);
  const [first, second, ...others] = forgotten;

  if (forgotten.length === answered.length) return `${nobody} any of the terms.`;
  if (first !== undefined && second === undefined) return `${nobody} ${first.label}.`;
  if (first !== undefined && second !== undefined) {
    if (others.length === 0) return `${nobody} ${first.label} or ${second.label}.`;
    const rest = others.length === 1 ? "1 other term" : `${others.length} other terms`;
    return `${nobody} ${first.label}, ${second.label} or ${rest}.`;
  }

  if (rememberedShare(worst) === 1) return everythingRemembered(all, kind);
  if (rememberedShare(best) === rememberedShare(worst)) return null;
  const by = kind === "demo" ? "in" : "by";
  return `${best.label} was remembered most, ${by} ${best.remembered} of ${best.shown}.`;
}

/** The results in one or two sentences, counts only. */
export function headline(totals: Totals): string {
  const { realCount: all, roleCorrectCount } = totals.summary;
  if (all === 0) return "Nobody has answered yet.";

  const role = roleSentence(roleCorrectCount, all, totals.kind);
  const term = termSentence(totals.terms, all, totals.kind);
  return term === null ? role : `${role} ${term}`;
}

export function callSentence(totals: Totals): string | null {
  const { realCount: all, callYesCount: yes } = totals.summary;
  if (all === 0) return null;

  if (totals.kind === "demo") {
    if (all === 1) return yes === 1 ? "It says yes to a call." : "It does not say yes to a call.";
    if (yes === 0) return "No answer says yes to a call.";
    if (yes === all) return `${everyone(all, totals.kind)} say yes to a call.`;
    return `${yes} of ${all} ${yes === 1 ? "says" : "say"} yes to a call.`;
  }
  if (all === 1) {
    return yes === 1 ? "They would call." : "They did not say yes to a call.";
  }
  if (yes === 0) return "Nobody said yes to a call.";
  if (yes === all) return `${everyone(all, totals.kind)} would call.`;
  return `${yes} of ${all} would call.`;
}

/** The mean score as a sentence. Null while the numbers are too small for a percentage. */
export function scoreSentence(totals: Totals): string | null {
  const { score, realCount } = totals.summary;
  if (score === null || realCount < FEWEST_ANSWERS_FOR_PERCENTAGES) return null;

  const percent = Math.round(score * 100);
  return percent > 0
    ? `With guesses taken out, ${percent} percent of the tested terms stuck.`
    : "The taps were no better than guessing.";
}

export function lookingNowSentence(count: number): string {
  return count === 1 ? "1 person is looking right now." : `${count} people are looking right now.`;
}

/** One term's numbers, for the line under the page and for the mark's accessible name. */
export function termReadout(term: TermCounts): string {
  if (term.shown === 0) return `${term.label}: no answers yet.`;

  const remembered = `${term.label}: remembered by ${term.remembered} of ${term.shown}.`;
  if (term.recalled === 0) return remembered;
  return `${remembered} ${term.recalled} named it before seeing the list.`;
}
