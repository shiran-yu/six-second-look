// Finds what a reader wrote among the printed words of a made-up resume, whether we tested it or not.
// A real page never comes here: its text stays in the owner's browser.

import type { Infer } from "convex/values";
import type { boxValidator } from "../convex/schema.ts";
import { functionWords } from "./grammar.ts";

type Box = Infer<typeof boxValidator>;

/** Lines in reading order, and the words on them. Positions are shares of the page. */
export interface PrintedPage {
  lines: readonly (readonly [y: number, height: number])[];
  /** `before` is what stands between a word and the one before it, or a line break where a passage starts. */
  words: readonly (readonly [text: string, before: string, line: number, x: number, width: number])[];
}

/** Printed words that follow one another, by their numbers on the page. */
export interface Run {
  from: number;
  to: number;
}

export interface Printed {
  key: string;
  label: string;
  boxes: Box[]; // one for each line it stands on
}

const MOST_RUNS = 16;
const NEW_PASSAGE = "\n";

// Said of any resume, or in any sentence. Alone they show nothing.
const dull = new Set(
  `able always available background best career company contact curriculum cv day days details did done duties
  education email employment enjoy experience full get give good got great had history information job jobs keep
  kept know learn learned like line list look looked looking made make many month months name new nice number
  other page paper part people person personal phone position profile put quickly read references remember
  responsible resume role run running saw school section see seen skill skills some something statement strong
  take taken text thing things think time title took used using various vitae well whole word words work worked
  working write wrote year years`.split(/\s+/),
);

/** The words of a text, with where each one starts. */
export function wordsIn(text: string): { text: string; at: number }[] {
  return [...text.matchAll(/\d+(?:[.,]\d+)*%?|[\p{L}\p{N}]+(?:['’]\p{L}+)?|&/gu)].map((match) => ({
    text: match[0],
    at: match.index,
  }));
}

function keyOf(word: string): string {
  const plain = word.toLowerCase().replace(/['’]s$/, "").replace(/(?<=\d),(?=\d)|%$/g, "");
  if (plain === "&") return "and";
  if (plain.length > 4 && plain.endsWith("ies")) return `${plain.slice(0, -3)}y`;
  return plain.length > 3 && /[^sui]s$/.test(plain) ? plain.slice(0, -1) : plain;
}

// Left out at either end of a run.
const smallWords = new Set("a an the and or but of in on at to for from by with as is was i my her his their".split(" "));

const dullKeys = new Set([...dull].map(keyOf));

function isTelling(key: string): boolean {
  if (/^\d/.test(key)) return key.length > 1; // a single digit stands on every page
  return key.length > 1 && !functionWords.has(key) && !dullKeys.has(key);
}

/** The printed words that a reader wrote, longest runs first choice, in the order they were written. */
export function writtenRuns(text: string, page: PrintedPage): Run[] {
  const written = wordsIn(text).map((word) => keyOf(word.text));
  const keys = page.words.map(([word]) => keyOf(word));
  const isFollowing = (index: number) => /^(?: ?& ?|[ \-–/])$/.test(page.words[index]?.[1] ?? NEW_PASSAGE);
  const lengthAt = (start: number, at: number) => {
    let length = 0;
    while (
      start + length < written.length &&
      written[start + length] === keys[at + length] &&
      (length === 0 || isFollowing(at + length))
    ) length++;
    return length;
  };

  const found: Run[][] = []; // for each piece of the text, the places where it can stand
  for (let start = 0; start < written.length; ) {
    const lengths = keys.map((_, at) => lengthAt(start, at));
    let longest = Math.max(0, ...lengths);
    while (longest > 0 && smallWords.has(written[start + longest - 1] ?? "")) longest--;
    if (smallWords.has(written[start] ?? "") || !written.slice(start, start + longest).some(isTelling)) {
      start++;
      continue;
    }
    found.push(lengths.flatMap((length, at) => (length >= longest ? [{ from: at, to: at + longest - 1 }] : [])));
    start += longest;
  }

  // A word that is printed more than once is meant where the rest of the answer is.
  const lineOf = (run: Run) => page.words[run.from]?.[2] ?? 0;
  const yOf = (run: Run) => page.lines[lineOf(run)]?.[0] ?? 0;
  const settled = found.flatMap((places) => (places.length === 1 ? places : []));
  const distance = (run: Run) => Math.min(...settled.map((other) => Math.abs(yOf(other) - yOf(run))));
  const chosen = found.flatMap((places) => {
    const [first, ...others] = places;
    if (first === undefined) return [];
    if (settled.length === 0) return [first];
    return [others.reduce((best, run) => (distance(run) < distance(best) ? run : best), first)];
  });
  return withoutRepeatedRuns(chosen, keys).slice(0, MOST_RUNS);
}

/** Puts what was heard later behind what was heard before. */
export function joinRuns(earlier: readonly Run[], later: readonly Run[], page: PrintedPage): Run[] {
  return withoutRepeatedRuns([...earlier, ...later], page.words.map(([word]) => keyOf(word))).slice(0, MOST_RUNS);
}

function withoutRepeatedRuns(runs: readonly Run[], keys: readonly string[]): Run[] {
  const wordsOf = ({ from, to }: Run) => ` ${keys.slice(from, to + 1).join(" ")} `;
  return runs.filter((run, index) => {
    const isWithin = (other: Run) => wordsOf(other).includes(wordsOf(run));
    return !runs.some((other, place) =>
      isWithin(other) && (wordsOf(other) !== wordsOf(run) ? true : place < index),
    );
  });
}

/** What to write on the blank page beside the terms that are there already. */
export function printedPlaces(
  page: PrintedPage,
  runs: readonly Run[],
  shown: readonly { label: string; box?: Box | null }[],
): Printed[] {
  const shownKeys = shown.map(({ label }) => ` ${wordsIn(label).map(({ text }) => keyOf(text)).join(" ")} `);
  return runs.flatMap((run) => {
    const words = page.words.slice(run.from, run.to + 1);
    const boxes: Box[] = [];
    let lastLine = -1;
    for (const [, , line, x, width] of words) {
      const box = boxes.at(-1);
      if (line === lastLine && box !== undefined) box.width = x + width - box.x;
      else {
        const [y, height] = page.lines[line] ?? [0, 0];
        boxes.push({ x, y, width, height });
      }
      lastLine = line;
    }
    const keys = ` ${words.map(([word]) => keyOf(word)).join(" ")} `;
    const isShown =
      shownKeys.some((other) => other.includes(keys)) ||
      shown.some(({ box }) => box != null && boxes.some((own) => overlap(own, box)));
    const label = words.map(([word, before], index) => (index === 0 ? word : before + word)).join("");
    return isShown ? [] : [{ key: `${run.from}-${run.to}`, label, boxes }];
  });
}

function overlap(one: Box, other: Box): boolean {
  return (
    one.x < other.x + other.width && other.x < one.x + one.width &&
    one.y < other.y + other.height && other.y < one.y + one.height
  );
}

/** How many of the words on the page were written, with words counted as between spaces. */
export function countWritten(page: PrintedPage, runs: readonly Run[]): { written: number; all: number } {
  const written = new Set<number>();
  let all = 0;
  page.words.forEach(([, before], index) => {
    if (/\s/.test(before)) all++;
    if (runs.some(({ from, to }) => from <= index && index <= to)) written.add(all);
  });
  return { written: written.size, all };
}
