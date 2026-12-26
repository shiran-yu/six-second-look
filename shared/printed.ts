// Finds what a reader wrote among the printed words of a made-up resume, whether we tested it or not.
// A real page never comes here: its text stays in the owner's browser.

import type { Infer } from "convex/values";
import type { boxValidator } from "../convex/schema.ts";
import { functionWords } from "./grammar.ts";
import { spellings } from "./lexicon.ts";
import { withoutDenied } from "./terms.ts";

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

const MOST_RUNS = 100; // more than anybody writes, and a bound for what is stored
const NEW_PASSAGE = "\n";
const BREAK = ""; // no printed word has this key

// Said of any resume, about the look, or in any sentence. Alone they show nothing.
const dullWords = `able always available background best big bottom career code column company contact curriculum cv
  day days details did done duties education email employment end enjoy experience fast full get give good got
  great had hard history information job jobs keep kept know large layout learn learned left like line list long
  look looked looking lot lots made make many middle month months name new nice number other page paper part
  people person personal phone position practice profile put quick quickly ran read reading references remember
  responsible resume right role run running saw school section see seen side skill skills small some something
  statement strong take taken text thing things think time title took tool tools top used using various vitae
  well whole word words work worked working write wrote year years`.split(/\s+/);

// Names of tools that are also ordinary words: they count with a capital, or alone between commas.
const doubtful = new Set(["go", "rest"]);

// Left out at either end of a run.
const smallWords = new Set("a an the and or but of in on at to for from by with as is was i my her his their".split(" "));

const numbers = new Map(
  `one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen
  eighteen nineteen twenty`.split(/\s+/).map((word, index) => [word, String(index + 1)] as const),
);
for (const [index, word] of "thirty forty fifty sixty seventy eighty ninety".split(" ").entries()) {
  numbers.set(word, String(30 + 10 * index));
}

/** The words of a text, with where each one starts. An address is one word. */
export function wordsIn(text: string): { text: string; at: number }[] {
  const word = /[^\s@]+@[^\s@]+\.\w+|\d+(?:[.,]\d+)*%?|[\p{L}\p{N}]+(?:['’]\p{L}+)?|&/gu;
  return [...text.matchAll(word)].map((match) => ({ text: match[0], at: match.index }));
}

function keyOf(word: string): string {
  const plain = word.toLowerCase().replace(/['’]s$/, "").replace(/(?<=\d),(?=\d)|%$/g, "");
  if (plain === "&") return "and";
  if (plain === "apis") return "api";
  let single = plain;
  if (plain.length > 4 && plain.endsWith("ies")) single = `${plain.slice(0, -3)}y`;
  else if (plain.length > 3 && /[^sui]s$/.test(plain)) single = plain.slice(0, -1);
  const american = single.length > 6 ? single.replace(/is(?=(?:e|ed|er|ing|ation)$)/, "iz") : single;
  return numbers.get(american) ?? spellings.get(american) ?? american;
}

const dullKeys = new Set(dullWords.map(keyOf));

function isTelling(key: string): boolean {
  if (/^\d/.test(key)) return key.length > 1; // a single digit stands on every page
  return key.length > 1 && !functionWords.has(key) && !dullKeys.has(key) && !doubtful.has(key);
}

interface Written {
  key: string;
  /** For a doubtful word: it is written like a name, or stands alone. */
  isName: boolean;
}

/** What they wrote, without what they say was not there. */
function readAnswer(text: string, page: PrintedPage): Written[] {
  const said = withoutDenied(text, [...new Set(page.words.map(([word]) => word))]);
  return said.split(/[;\n]+/).flatMap((part): Written[] => {
    const words = wordsIn(part).map(({ text: word, at }): Written & { isSpelled: boolean } => {
      const isFirst = /(?:^|[.!?])\s*$/.test(part.slice(0, at));
      const isAlone = /(?:^|,)\s*$/.test(part.slice(0, at)) && /^\s*(?:,|\.?\s*$)/.test(part.slice(at + word.length));
      return { key: keyOf(word), isName: isAlone || (!isFirst && /^\p{Lu}/u.test(word)), isSpelled: /^\p{L}/u.test(word) };
    });
    // "twenty six" is one number.
    const joined = words.flatMap((word, index): Written[] => {
      const isTens = ({ key, isSpelled }: (typeof words)[number]) => isSpelled && /^[2-9]0$/.test(key);
      const isUnit = ({ key, isSpelled }: (typeof words)[number]) => isSpelled && /^[1-9]$/.test(key);
      const last = words[index - 1];
      const next = words[index + 1];
      if (last !== undefined && isTens(last) && isUnit(word)) return [];
      return [next !== undefined && isTens(word) && isUnit(next) ? { ...word, key: `${word.key[0]}${next.key}` } : word];
    });
    return [...joined, { key: BREAK, isName: false }];
  });
}

/** The printed words that a reader wrote, longest runs first choice, in the order they were written. */
export function writtenRuns(text: string, page: PrintedPage): Run[] {
  const written = readAnswer(text, page);
  const keys = page.words.map(([word]) => keyOf(word));
  const joinerOf = (at: number) => page.words[at]?.[1] ?? NEW_PASSAGE;
  const isFollowing = (at: number) => /^(?: ?& ?|[ \-–/]| [–-] )$/.test(joinerOf(at));

  /** How far the answer from `start` and the page from `at` say the same, without small words at the end. */
  const matchAt = (start: number, at: number): { run: Run; length: number } | null => {
    let length = 0;
    let printed = 0;
    let best: { run: Run; length: number } | null = null;
    while (printed === 0 || isFollowing(at + printed)) {
      const key = written[start + length]?.key ?? BREAK;
      const other = keys[at + printed];
      if (key === BREAK || other === undefined) break;
      const next = isFollowing(at + printed + 1) ? keys[at + printed + 1] : undefined;
      if (key === other) [length, printed] = [length + 1, printed + 1];
      // "hardworking" for "hard-working", and "back-end" for "backend"
      else if (key.length > 6 && next !== undefined && key === other + next) [length, printed] = [length + 1, printed + 2];
      else if (other.length > 6 && other === key + written[start + length + 1]?.key) [length, printed] = [length + 2, printed + 1];
      else break;
      if (!smallWords.has(keys[at + printed - 1] ?? "")) best = { run: { from: at, to: at + printed - 1 }, length };
    }
    if (best === null) return null;
    // "on-call" starts with a small word, "in charge" says no more than "charge".
    return smallWords.has(keys[at] ?? "") && (best.run.to === at || joinerOf(at + 1) !== "-") ? null : best;
  };
  const isMemory = ({ run, length }: { run: Run; length: number }, start: number) => {
    const words = keys.slice(run.from, run.to + 1);
    if (words.some(isTelling)) return true;
    if (words.some((key) => doubtful.has(key))) return written.slice(start, start + length).some(({ isName }) => isName);
    // Two dull words can say something together: "hard-working", "seven years".
    return words.length > 1 && (joinerOf(run.from + 1) === "-" || words.filter((key) => !smallWords.has(key)).length > 1 && words.some((key) => /^\d/.test(key)));
  };

  const found: Run[][] = []; // for each piece of the text, the places where it can stand
  for (let start = 0; start < written.length; ) {
    const matches = keys.flatMap((_, at) => matchAt(start, at) ?? []);
    const longest = Math.max(0, ...matches.map(({ length }) => length));
    const places = matches.filter((match) => match.length === longest && isMemory(match, start));
    if (places.length > 0) found.push(places.map(({ run }) => run));
    start += places.length > 0 ? longest : 1;
  }

  // A word that is printed more than once is meant where the rest of the answer is.
  const yOf = (run: Run) => page.lines[page.words[run.from]?.[2] ?? 0]?.[0] ?? 0;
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

/** Where the same words were lit before, or undefined. */
export function earlierPlaceOf(run: Run, earlier: readonly Run[], page: PrintedPage): number | undefined {
  const textOf = ({ from, to }: Run) => page.words.slice(from, to + 1).map(([word]) => keyOf(word)).join(" ");
  return earlier.find((other) => textOf(other) === textOf(run))?.from;
}

/** Puts what was heard later behind what was heard before. */
export function joinRuns(earlier: readonly Run[], later: readonly Run[], page: PrintedPage): Run[] {
  return withoutRepeatedRuns([...earlier, ...later], page.words.map(([word]) => keyOf(word))).slice(0, MOST_RUNS);
}

function withoutRepeatedRuns(runs: readonly Run[], keys: readonly string[]): Run[] {
  const texts = runs.map(({ from, to }) => ` ${keys.slice(from, to + 1).join(" ")} `);
  return runs.filter((_, index) => {
    const own = texts[index] ?? "";
    return !texts.some((other, place) => other.includes(own) && (other !== own || place < index));
  });
}

/** What to write on the blank page beside the terms that are there already. */
export function printedPlaces(
  page: PrintedPage,
  runs: readonly Run[],
  shown: readonly { label: string; box?: Box | null }[],
): Printed[] {
  const keysOf = (words: readonly string[]) => ` ${words.map(keyOf).join(" ")} `;
  const shownKeys = shown.map(({ label }) => keysOf(wordsIn(label).map(({ text }) => text)));
  const isCovered = (at: number) => {
    const [, , line, x, width] = page.words[at] ?? ["", "", 0, 0, 0];
    const [y, height] = page.lines[line] ?? [0, 0];
    const [middle, centre] = [x + width / 2, y + height / 2];
    return shown.some(
      ({ box }) => box != null && middle > box.x && middle < box.x + box.width && centre > box.y && centre < box.y + box.height,
    );
  };
  const isSmall = (at: number) => smallWords.has(keyOf(page.words[at]?.[0] ?? ""));

  return runs.flatMap((run) => {
    // A term that is shown can stand in the middle of what they wrote. The rest is shown on its own.
    const pieces: Run[] = [];
    for (let at = run.from; at <= run.to; at++) {
      if (isCovered(at)) continue;
      const last = pieces.at(-1);
      if (last !== undefined && last.to === at - 1) last.to = at;
      else pieces.push({ from: at, to: at });
    }
    return pieces.flatMap((piece): Printed[] => {
      let { from, to } = piece;
      const isWhole = from === run.from && to === run.to;
      while (!isWhole && from < to && isSmall(from)) from++;
      while (!isWhole && to > from && isSmall(to)) to--;
      const words = page.words.slice(from, to + 1);
      const texts = words.map(([word]) => word);
      if (!isWhole && !texts.some((word) => isTelling(keyOf(word)))) return [];
      if (shownKeys.some((other) => other.includes(keysOf(texts)))) return [];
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
      const label = words.map(([word, before], index) => (index === 0 ? word : before + word)).join("");
      return [{ key: `${from}-${to}`, label, boxes }];
    });
  });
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
