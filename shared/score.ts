// Scores one answer, sums up many, and writes the spoken summary.

import { namedTerms } from "./terms.ts";

export type Call = "yes" | "maybe" | "no";

export type AnswerScore = {
  hits: number; // targets tapped or named from memory
  falseAlarms: number; // decoys tapped
  targets: number;
  decoys: number;
  score: number; // hit rate minus false alarm rate, -1 to 1
};

export type AnswerForSummary = {
  isSample: boolean;
  roleCorrect: boolean;
  call: Call;
  score: number;
};

export type Summary = {
  realCount: number;
  roleCorrectCount: number;
  callYesCount: number;
  roleCorrectRate: number | null; // null when there are no real answers
  callYesRate: number | null;
  score: number | null; // mean score
};

const FEWEST_ANSWERS_FOR_VERDICT = 3;
const FEWEST_ANSWERS_FOR_PERCENTAGE = 5;
const MOST_WORDS_IN_VERDICT = 59;
const LONGEST_SPOKEN_WORD = 12; // a longer run of letters takes the time of two words or more

// A target counts once, whether it was tapped, named from memory, or both. Naming a decoy from
// memory is not counted: free recall is matched against targets only.
export function scoreAnswer(input: {
  terms: readonly { id: string; kind: "target" | "decoy" }[];
  tappedIds: readonly string[];
  recalledIds: readonly string[];
}): AnswerScore {
  const tapped = new Set(input.tappedIds);
  const recalled = new Set(input.recalledIds);
  const seen = new Set<string>();
  let hits = 0;
  let falseAlarms = 0;
  let targets = 0;
  let decoys = 0;
  for (const term of input.terms) {
    if (seen.has(term.id)) continue;
    seen.add(term.id);
    if (term.kind === "target") {
      targets++;
      if (tapped.has(term.id) || recalled.has(term.id)) hits++;
    } else {
      decoys++;
      if (tapped.has(term.id)) falseAlarms++;
    }
  }
  const hitRate = targets === 0 ? 0 : hits / targets;
  const falseAlarmRate = decoys === 0 ? 0 : falseAlarms / decoys;
  return { hits, falseAlarms, targets, decoys, score: hitRate - falseAlarmRate };
}

// The targets a reviewer named in what they typed or said before any term was shown.
export function recalledTerms(
  text: string,
  targets: readonly { id: string; label: string }[],
): string[] {
  const named = new Set(
    namedTerms(
      targets.map((target) => target.label),
      text,
    ),
  );
  return targets.filter((target) => named.has(target.label)).map((target) => target.id);
}

// Sample answers are shown but never counted.
export function summarise(answers: readonly AnswerForSummary[]): Summary {
  const real = answers.filter((answer) => !answer.isSample);
  const realCount = real.length;
  const roleCorrectCount = real.filter((answer) => answer.roleCorrect).length;
  const callYesCount = real.filter((answer) => answer.call === "yes").length;
  const total = real.reduce((sum, answer) => sum + answer.score, 0);
  return {
    realCount,
    roleCorrectCount,
    callYesCount,
    roleCorrectRate: realCount === 0 ? null : roleCorrectCount / realCount,
    callYesRate: realCount === 0 ? null : callYesCount / realCount,
    score: realCount === 0 ? null : total / realCount,
  };
}

function howMany(count: number, all: number, action: string): string {
  if (count === 0) return `Nobody ${action}.`;
  if (count === all) return `All ${all} ${action}.`;
  return count === 1 ? `1 person ${action}.` : `${count} people ${action}.`;
}

function listOf(labels: readonly string[], joiner: string): string {
  return labels.join(` ${joiner} `);
}

function wordCount(text: string): number {
  return text
    .split(/\s+/)
    .reduce((count, word) => count + Math.ceil(word.length / LONGEST_SPOKEN_WORD), 0);
}

// One paragraph to be read aloud, under 60 words, built only from the numbers. Null until three
// real people have answered; it says how much stuck from five on. `topRemembered` and `topMissed`
// are term labels, best first.
export function verdictScript(
  summary: Summary,
  topRemembered: readonly string[],
  topMissed: readonly string[],
): string | null {
  const people = summary.realCount;
  if (people < FEWEST_ANSWERS_FOR_VERDICT || summary.score === null) return null;
  const percent = Math.round(summary.score * 100);
  const fixed = [
    `${people} people saw your page for six seconds each.`,
    howMany(summary.roleCorrectCount, people, "picked the right job"),
    howMany(summary.callYesCount, people, "would call you"),
  ];
  const score =
    percent > 0
      ? `With guesses taken out, ${percent} percent of the tested terms stuck.`
      : "Their taps were no better than guessing.";
  const closing = people < FEWEST_ANSWERS_FOR_PERCENTAGE ? [] : [score];
  // Fewer terms are named when long labels would push the paragraph past its length.
  for (const limit of [2, 1]) {
    const remembered = topRemembered.slice(0, limit);
    const missed = topMissed.slice(0, limit);
    const sentences = [...fixed];
    if (remembered.length > 0) {
      sentences.push(`They remembered ${listOf(remembered, "and")} best.`);
    }
    if (missed.length === 1) sentences.push(`Least noticed was ${missed[0]}.`);
    if (missed.length > 1) sentences.push(`Least noticed were ${listOf(missed, "and")}.`);
    sentences.push(...closing);
    const script = sentences.join(" ");
    if (wordCount(script) <= MOST_WORDS_IN_VERDICT) return script;
  }
  return [...fixed, ...closing].join(" ");
}
