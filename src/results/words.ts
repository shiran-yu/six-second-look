// Turns the counts of a results query into rankings and sentences. No React, no Convex.

import type { TermPair } from "../../shared/compare.ts";
import { FOLD_HIDE_AT, FOLD_MIN_ANSWERS, termsBelowFold } from "../../shared/fold.ts";
import type { FoldSummary, FoldTerm } from "../../shared/fold.ts";
import type { Summary, TermKind } from "../../shared/score.ts";
import type { FractionalBox } from "../ui/index.ts";

/** Days on which something is deleted. */
export const longDate = new Intl.DateTimeFormat(undefined, { dateStyle: "long" });

export type TermCounts = {
  label: string;
  kind: TermKind;
  asked: boolean; // the job posting asks for it
  shown: number;
  tapped: number;
  recalled: number;
  remembered: number; // tapped, named, or both
  partly: number; // named in part, and not tapped
  notReached: number; // neither of these, and never on screen
  sampleShown: number;
  sampleTapped: number;
};

export type PageKind = "demo" | "user";

export type Totals = {
  kind: PageKind;
  summary: Summary; // real answers only
  terms: readonly TermCounts[];
};

// Below this many real answers the view gives counts only and says that one more can change them.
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

/** Terms on the page that were not tested and that somebody named, most named first. */
export function namedExtras<Term extends TermCounts>(terms: readonly Term[]): Term[] {
  return terms
    .filter((term) => term.kind === "extra" && term.recalled > 0)
    .sort((first, second) => second.recalled - first.recalled);
}

/**
 * The terms on the page that somebody remembered, with their places. Null when one has no place,
 * because a page that is blank but for these would leave it out.
 */
export function stuckTerms<
  Term extends { kind: TermKind; remembered: number; box: FractionalBox | null },
>(terms: readonly Term[]): (Term & { box: FractionalBox })[] | null {
  const remembered = terms.filter((term) => term.kind !== "decoy" && term.remembered > 0);
  const placed = remembered.flatMap((term) => (term.box === null ? [] : [{ ...term, box: term.box }]));
  return placed.length === remembered.length ? placed : null;
}

/** Terms that were never on the page, most often tapped or named first. */
export function rankedDecoys<Term extends TermCounts>(terms: readonly Term[]): Term[] {
  return terms
    .filter((term) => term.kind === "decoy")
    .sort(
      (first, second) =>
        rememberedShare(second) - rememberedShare(first) ||
        share(second.sampleTapped, second.sampleShown) -
          share(first.sampleTapped, first.sampleShown),
    );
}

function everyone(all: number, kind: PageKind): string {
  return all === 2 ? `Both ${kind === "demo" ? "answers" : "people"}` : `All ${answerers(all, kind)}`;
}

function roleSentence(correct: number, all: number, kind: PageKind): string {
  if (kind === "demo") {
    if (all === 1) return `The only answer so far picks the ${correct === 1 ? "right" : "wrong"} job.`;
    if (correct === 0) return `None of the ${all} answers picks the right job.`;
    if (correct === all) return `${everyone(all, kind)} pick the right job.`;
    return `${correct} of ${all} answers ${correct === 1 ? "picks" : "pick"} the right job.`;
  }
  if (all === 1) {
    return correct === 1
      ? "1 person has looked, and picked the right job."
      : "1 person has looked, and picked the wrong job.";
  }
  if (correct === 0) return `None of the ${all} people picked the right job.`;
  if (correct === all) return `${everyone(all, kind)} picked the right job.`;
  return `${correct} of ${all} people picked the right job.`;
}

function nobodyRemembered(all: number, kind: PageKind): string {
  if (kind === "demo") return all === 1 ? "It does not include" : "No answer includes";
  return all === 1 ? "They did not name or pick" : "Nobody named or picked";
}

function everythingRemembered(all: number, kind: PageKind): string {
  if (kind === "demo") {
    return all === 1 ? "It includes every term." : "Every answer includes every term.";
  }
  return all === 1 ? "They remembered every term." : "Everyone remembered every term.";
}

/** Nobody remembered it, and nobody had it on screen, so nobody forgot it either. */
function wasNeverOnScreen(term: TermCounts): boolean {
  return term.remembered === 0 && term.notReached === term.shown;
}

function neverOnScreenSentence(terms: readonly TermCounts[]): string {
  const [first, second, ...others] = terms.map((term) => term.label);
  if (second === undefined) return `${first} was never on screen.`;
  if (others.length === 0) return `${first} and ${second} were never on screen.`;
  const rest = others.length === 1 ? "1 other term" : `${others.length} other terms`;
  return `${first}, ${second} and ${rest} were never on screen.`;
}

function termSentences(terms: readonly TermCounts[], all: number, kind: PageKind): string[] {
  const answered = rankedTargets(terms).filter((term) => term.shown > 0);
  const neverOnScreen = answered.filter(wasNeverOnScreen);
  const reached = answered.filter((term) => !wasNeverOnScreen(term));
  const sentence = reachedSentence(reached, reached.length === answered.length, all, kind);
  return [
    ...(sentence === null ? [] : [sentence]),
    ...(neverOnScreen.length === 0 ? [] : [neverOnScreenSentence(neverOnScreen)]),
  ];
}

/** About the ranked terms that somebody had on screen. `areAll` is false when others were not. */
function reachedSentence(
  answered: readonly TermCounts[],
  areAll: boolean,
  all: number,
  kind: PageKind,
): string | null {
  const best = answered[0];
  const worst = answered.at(-1);
  if (best === undefined || worst === undefined) return null;

  // Terms the posting asks for matter most, so they are named first.
  const forgotten = answered
    .filter((term) => term.remembered === 0 && term.partly === 0)
    .sort((first, second) => Number(second.asked) - Number(first.asked));
  const nobody = nobodyRemembered(all, kind);
  const [first, second, ...others] = forgotten;

  if (areAll && forgotten.length === answered.length) return `${nobody} any of the terms.`;
  if (first !== undefined && second === undefined) return `${nobody} ${first.label}.`;
  if (first !== undefined && second !== undefined) {
    if (others.length === 0) return `${nobody} ${first.label} or ${second.label}.`;
    const rest = others.length === 1 ? "1 other term" : `${others.length} other terms`;
    return `${nobody} ${first.label}, ${second.label} or ${rest}.`;
  }

  if (areAll && rememberedShare(worst) === 1) return everythingRemembered(all, kind);
  if (rememberedShare(best) === rememberedShare(worst)) return null;
  const by = kind === "demo" ? "in" : "by";
  return `${best.label} was remembered most, ${by} ${best.remembered} of ${best.shown}.`;
}

/** The results in a few sentences, counts only. */
export function headline(totals: Totals): string {
  const { realCount: all, roleCorrectCount } = totals.summary;
  if (all === 0) return "Nobody has answered yet.";

  return [
    roleSentence(roleCorrectCount, all, totals.kind),
    ...termSentences(totals.terms, all, totals.kind),
  ].join(" ");
}

export function callSentence(totals: Totals): string | null {
  const { realCount: all, callYesCount: yes, callMaybeCount: maybe } = totals.summary;
  if (all === 0) return null;

  if (totals.kind === "demo") {
    if (all === 1) return `It says ${yes === 1 ? "yes" : maybe === 1 ? "maybe" : "no"} to a call.`;
    if (yes === all) return `${everyone(all, totals.kind)} say yes to a call.`;
    const also = maybe === 0 ? "" : `, and ${maybe} ${maybe === 1 ? "says" : "say"} maybe`;
    if (yes === 0) return `No answer says yes to a call${also}.`;
    return `${yes} of ${all} ${yes === 1 ? "says" : "say"} yes to a call${also}.`;
  }
  if (all === 1) {
    return yes === 1 ? "They would call." : `They said ${maybe === 1 ? "maybe" : "no"} to a call.`;
  }
  if (yes === all) return `${everyone(all, totals.kind)} would call.`;
  const also = maybe === 0 ? "" : `, and ${maybe} said maybe`;
  if (yes === 0) return `Nobody said yes to a call${also}.`;
  return `${yes} of ${all} would call${also}.`;
}

/** The mean score as a sentence. Null while the numbers are too small for a percentage. */
export function scoreSentence(totals: Totals): string | null {
  const { score, realCount } = totals.summary;
  if (score === null || realCount < FEWEST_ANSWERS_FOR_PERCENTAGES) return null;

  const percent = Math.round(score * 100);
  return percent > 0
    ? `With wrong picks taken off, the score is ${percent} out of 100.`
    : "The answers were no better than tapping at random.";
}

export function lookingNowSentence(count: number): string {
  return count === 1 ? "1 person is looking right now." : `${count} people are looking right now.`;
}

/** One version's side of the comparison. */
export type VersionCounts = Pick<Summary, "realCount" | "roleCorrectCount" | "callYesCount"> & {
  answered: number; // everyone, while the other counts are of the newest answers
};

export type TalliedTerm = { label: string; kind: TermKind; remembered: number };

export type ComparisonGroup = {
  heading: string;
  rows: { label: string; before: string; now: string }[];
};

/** Why there is no comparison yet. Null once both versions have an answer. */
export function nothingToCompare(before: VersionCounts, now: VersionCounts): string | null {
  if (before.realCount === 0) {
    return "Nobody answered the version before, so there is nothing to compare with.";
  }
  if (now.realCount > 0) return null;
  return `${answerers(before.answered, "user")} answered the version before. The counts appear here side by side once someone answers this one. Send it to people who have not seen the page.`;
}

function answeredWords({ answered, realCount }: VersionCounts): string {
  return answered > realCount ? `${answered}, newest ${realCount} counted` : `${answered}`;
}

/** The rows of the comparison: the whole page, then the terms with the biggest gain first. */
export function comparisonGroups(
  before: VersionCounts,
  now: VersionCounts,
  terms: readonly TermPair<TalliedTerm>[],
): ComparisonGroup[] {
  const withPercent = Math.min(before.realCount, now.realCount) >= FEWEST_ANSWERS_FOR_PERCENTAGES;
  // No-break spaces keep "1 of 4" on one line in a narrow column.
  const words = (count: number, { realCount }: VersionCounts): string => {
    const percent = withPercent ? ` (${Math.round(share(count, realCount) * 100)}%)` : "";
    return `${count}\u00a0of\u00a0${realCount}${percent}`;
  };
  // A term that is not on the page is a wrong pick. The group on neither page says so
  // in its heading.
  const termWords = (term: TalliedTerm | null, version: VersionCounts, isOnNeither: boolean): string => {
    if (term === null) return "not tested";
    return `${words(term.remembered, version)}${term.kind === "decoy" && !isOnNeither ? " picked it" : ""}`;
  };
  const gain = (pair: TermPair<TalliedTerm>): number =>
    share(pair.now?.remembered ?? 0, now.realCount) -
    share(pair.before?.remembered ?? 0, before.realCount);
  const byGain = [...terms].sort((first, second) => gain(second) - gain(first));
  const termRow = (pair: TermPair<TalliedTerm>) => {
    const isOnNeither = pair.before?.kind === "decoy" && pair.now?.kind === "decoy";
    return {
      label: (pair.now ?? pair.before)?.label ?? "",
      before: termWords(pair.before, before, isOnNeither),
      now: termWords(pair.now, now, isOnNeither),
    };
  };
  const rowsOf = (kindBefore: TermKind, kindNow: TermKind) =>
    byGain
      .filter((pair) => pair.before?.kind === kindBefore && pair.now?.kind === kindNow)
      .map(termRow);

  return [
    {
      heading: "The whole page",
      rows: [
        { label: "People who answered", before: answeredWords(before), now: answeredWords(now) },
        {
          label: "Picked the right job",
          before: words(before.roleCorrectCount, before),
          now: words(now.roleCorrectCount, now),
        },
        {
          label: "Would call",
          before: words(before.callYesCount, before),
          now: words(now.callYesCount, now),
        },
      ],
    },
    { heading: "Added since the version before", rows: rowsOf("decoy", "target") },
    { heading: "Remembered, on both pages", rows: rowsOf("target", "target") },
    { heading: "Taken off since the version before", rows: rowsOf("target", "decoy") },
    // Here the biggest drop comes first.
    { heading: "Picked, though on neither page. Fewer is better", rows: rowsOf("decoy", "decoy").reverse() },
    {
      heading: "Tested in one version only",
      rows: terms.filter((pair) => pair.before === null || pair.now === null).map(termRow),
    },
  ].filter((group) => group.rows.length > 0);
}

/** The line that opens the terms that were never on the page. */
export function wrongPicksWords(decoys: readonly TermCounts[], realCount: number, kind: PageKind): string {
  const one = decoys.length === 1;
  const said = `${decoys.length} ${one ? "term" : "terms"} on the list ${one ? "was" : "were"} never on the page`;
  if (realCount === 0) return said;
  const picks = decoys.reduce((sum, term) => sum + term.remembered, 0);
  const amount = picks === 0 ? "no wrong picks" : picks === 1 ? "1 wrong pick" : `${picks} wrong picks`;
  return `${said}: ${amount} from ${answerers(realCount, kind)}`;
}

function partlyWords({ partly, remembered }: TermCounts): string {
  return `${partly} ${remembered > 0 ? "more " : ""}named part of it`;
}

/** The two blank sheets in a sentence, for people who cannot see them. */
export function sheetsWords(before: number, now: number): string {
  const amount = (count: number) => (count === 0 ? "none" : `${count}`);
  return `Two sheets, blank except for the tested terms that someone remembered: ${amount(before)} on the version before, ${amount(now)} on this one. The tables below give each count.`;
}

/** Whether anyone named this term from memory, only picked it from the list, or neither. */
export function termRecallTone(
  term: Pick<TermCounts, "recalled" | "remembered">,
): "remembered" | "picked" | "none" {
  if (term.recalled > 0) return "remembered";
  if (term.remembered > 0) return "picked";
  return "none";
}

/** One term's numbers, for the line under the page and for the mark's accessible name. */
export function termReadout(term: TermCounts): string {
  if (term.shown === 0) return `${term.label}: no answers yet.`;
  if (term.kind === "extra") {
    return `${term.label}: named without help by ${term.recalled} of ${term.shown}. Not part of the score.`;
  }
  const sentences = [`${term.label}: remembered by ${term.remembered} of ${term.shown}.`];
  if (term.recalled > 0) sentences.push(`${term.recalled} named it before seeing the list.`);
  if (term.partly > 0) sentences.push(`${partlyWords(term)}.`);
  if (term.notReached > 0) {
    sentences.push(`${term.notReached} of ${term.shown} never scrolled this far.`);
  }
  return sentences.join(" ");
}

/** One term's numbers for the marked page, separating cold recall from list-only picks. */
export function memoryReadout(term: TermCounts, memoryOnly = false): string {
  if (term.shown === 0) return `${term.label}: no answers yet.`;
  if (term.kind === "extra") {
    return `${term.label}: named without help by ${term.recalled} of ${term.shown}. Not part of the score.`;
  }
  if (memoryOnly) {
    const sentences = [`${term.label}: named from memory by ${term.recalled} of ${term.shown}.`];
    const pickedOnly = term.remembered - term.recalled;
    if (pickedOnly > 0) {
      sentences.push(`${pickedOnly} ${term.recalled > 0 ? "more " : ""}picked it from the list.`);
    }
    if (term.partly > 0) sentences.push(`${partlyWords(term)}.`);
    if (term.notReached > 0) {
      sentences.push(`${term.notReached} of ${term.shown} never scrolled this far.`);
    }
    return sentences.join(" ");
  }
  if (term.remembered > 0 && term.recalled === 0) {
    const sentences = [
      `${term.label}: picked from the list by ${term.remembered} of ${term.shown} (none named from memory).`,
    ];
    if (term.partly > 0) sentences.push(`${partlyWords(term)}.`);
    if (term.notReached > 0) {
      sentences.push(`${term.notReached} of ${term.shown} never scrolled this far.`);
    }
    return sentences.join(" ");
  }
  return termReadout(term);
}

/** The same for a term that so far only the made-up sample answers remember. */
export function sampleReadout(term: TermCounts): string {
  return `${term.label}: remembered in ${term.sampleTapped} of ${term.sampleShown} made-up sample answers.`;
}

/** The small text beside a term in the lists. */
export function termNote(term: TermCounts): string | undefined {
  const notes: string[] = [];
  // Tested terms stand under a heading that says it.
  if (term.asked && term.kind !== "target") notes.push("the posting asks for this");
  // An extra is listed because it was named, and its meter gives that count.
  if (term.recalled > 0 && term.kind !== "extra") notes.push(`named from memory by ${term.recalled}`);
  if (term.partly > 0) notes.push(partlyWords(term));
  if (term.notReached > 0) notes.push(`${term.notReached} of ${term.shown} never scrolled this far`);
  return notes.length === 0 ? undefined : notes.join(", ");
}

/** Where half of real reviewers stopped in six seconds, and which job-asked terms sit below it. */
export function foldSentence(
  fold: FoldSummary | null,
  terms: readonly FoldTerm[],
  kind: PageKind,
): string | null {
  if (fold === null || fold.measuredCount < FOLD_MIN_ANSWERS || fold.medianBottom >= FOLD_HIDE_AT) {
    return null;
  }
  const percent = Math.round(fold.medianBottom * 100);
  const opening = `Half stopped at ${percent}% down the page (${answerers(fold.measuredCount, kind)}).`;
  const placedAsked = terms.filter(
    (term) => term.asked && term.box !== null && term.box !== undefined,
  );
  const below = termsBelowFold(placedAsked, fold.medianBottom);
  const [first, second, ...others] = below.map((term) => term.label);
  if (first === undefined) {
    return placedAsked.length > 0 ? `${opening} No job-asked terms sit below that line.` : opening;
  }
  if (second === undefined) {
    return `${opening} 1 job-asked term sits below that line: ${first}.`;
  }
  if (others.length === 0) {
    return `${opening} 2 job-asked terms sit below that line: ${first} and ${second}.`;
  }
  return `${opening} ${below.length} job-asked terms sit below that line: ${first}, ${second} and ${others.length} more.`;
}
