// The text of the page with the place of every character, built from the PDF's text items.

import { unionBox } from "./boxes.ts";
import type { Box } from "./boxes.ts";

/** The fields of a pdf.js text item that are read here. */
export interface PdfTextItem {
  str: string;
  /** Six numbers that place the text in PDF units. */
  transform: readonly number[];
  /** Length of the text along its baseline, in PDF units. */
  width: number;
  hasEOL: boolean;
}

/** One text item on the page image. */
export interface TextRun {
  text: string;
  box: Box;
  /** False for turned or mirrored text, whose characters do not sit side by side in the box. */
  upright: boolean;
  /** The file says a line ends after this run. */
  endsLine: boolean;
}

/** Where one run sits in the text of its line. */
export interface LinePiece {
  start: number;
  end: number;
  box: Box;
  upright: boolean;
  /** Left edge of each character, then the right edge of the last one. */
  edges: number[];
}

/** Words that sit side by side on the page. */
export interface TextLine {
  text: string;
  pieces: LinePiece[];
}

// Share of the font size that letters reach above and below the baseline.
const ASCENT = 0.85;
const DESCENT = 0.25;

// Gaps between two runs, as a share of the line height.
const WORD_GAP = 0.15;
const COLUMN_GAP = 1.2;
const OVERLAP_ALLOWED = 0.5;

// The same characters shared/terms.ts drops, so a term label is found again in the line text.
const INVISIBLE_CHARACTERS =
  /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g;

const WORD_CHARACTER = /[\p{L}\p{N}]/u;

// Character widths of Arial in thousandths of the font size. Other common fonts are close in proportion.
const WIDTHS = new Map(
  (
    [
      [222, "'ijl|"],
      [278, " !,./:;[]\\ftI"],
      [333, "r()-`\""],
      [500, "ckvsxyzJ"],
      [584, "+<=>"],
      [611, "FTZ"],
      [667, "ABEKPSVXY&"],
      [722, "CDHNRUw"],
      [778, "GOQ"],
      [833, "Mm"],
      [944, "W%@—"],
    ] as const
  ).flatMap(([width, characters]) => [...characters].map((character) => [character, width] as const)),
);
const USUAL_WIDTH = 556;

function characterWidth(character: string): number {
  return WIDTHS.get(character) ?? USUAL_WIDTH;
}

function characterEdges(text: string, box: Box): number[] {
  const widths = Array.from({ length: text.length }, (_, index) => characterWidth(text.charAt(index)));
  const whole = widths.reduce((sum, width) => sum + width, 0);
  const edges = [box.x];
  let passed = 0;
  for (const width of widths) {
    passed += width;
    edges.push(box.x + (box.width * passed) / whole);
  }
  return edges;
}

/**
 * Places a text item on the page image. `viewportTransform` and `scale` come from the
 * pdf.js viewport the page was drawn with. Null when the item has no size.
 */
export function runFromItem(
  item: PdfTextItem,
  viewportTransform: readonly number[],
  scale: number,
): TextRun | null {
  const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0] = viewportTransform;
  const [itemA = 0, itemB = 0, itemC = 0, itemD = 0, itemE = 0, itemF = 0] = item.transform;
  // The baseline direction, the upward direction and the start of the baseline, in pixels.
  const along = { x: a * itemA + c * itemB, y: b * itemA + d * itemB };
  const up = { x: a * itemC + c * itemD, y: b * itemC + d * itemD };
  const origin = { x: a * itemE + c * itemF + e, y: b * itemE + d * itemF + f };

  const alongLength = Math.hypot(along.x, along.y);
  const fontSize = Math.hypot(up.x, up.y);
  const length = item.width * scale;
  if (alongLength === 0 || fontSize === 0 || length <= 0) return null;

  const end = {
    x: origin.x + (along.x / alongLength) * length,
    y: origin.y + (along.y / alongLength) * length,
  };
  const corners = [origin, end].flatMap((point) => [
    { x: point.x + up.x * ASCENT, y: point.y + up.y * ASCENT },
    { x: point.x - up.x * DESCENT, y: point.y - up.y * DESCENT },
  ]);
  const left = Math.min(...corners.map((corner) => corner.x));
  const top = Math.min(...corners.map((corner) => corner.y));
  const right = Math.max(...corners.map((corner) => corner.x));
  const bottom = Math.max(...corners.map((corner) => corner.y));

  return {
    text: item.str.normalize("NFKC").replace(INVISIBLE_CHARACTERS, "").replace(/\s+/g, " "),
    box: { x: left, y: top, width: right - left, height: bottom - top },
    upright: along.x > 0 && Math.abs(along.y) < 0.05 * alongLength && up.y < 0,
    endsLine: item.hasEOL,
  };
}

function gapBetween(before: LinePiece, run: TextRun): number {
  return run.box.x - (before.box.x + before.box.width);
}

function continuesLine(before: LinePiece, run: TextRun): boolean {
  if (!before.upright || !run.upright) return false;
  const height = Math.min(before.box.height, run.box.height);
  const drop = run.box.y + run.box.height / 2 - (before.box.y + before.box.height / 2);
  const gap = gapBetween(before, run);
  return (
    Math.abs(drop) < height / 2 && gap > -OVERLAP_ALLOWED * height && gap < COLUMN_GAP * height
  );
}

/**
 * Joins runs into lines, in the order the file gives them. A wide gap starts a new line,
 * so two columns side by side never read as one sentence.
 */
export function linesFromRuns(runs: readonly TextRun[]): TextLine[] {
  const lines: TextLine[] = [];
  let line: TextLine | null = null;
  let lineEnded = true;
  for (const run of runs) {
    if (run.text.trim() === "") {
      if (line !== null && !lineEnded && !line.text.endsWith(" ")) line.text += " ";
      lineEnded ||= run.endsLine;
      continue;
    }
    const before = line?.pieces[line.pieces.length - 1];
    if (line === null || before === undefined || lineEnded || !continuesLine(before, run)) {
      line = { text: "", pieces: [] };
      lines.push(line);
    } else if (gapBetween(before, run) > WORD_GAP * run.box.height && !line.text.endsWith(" ")) {
      line.text += " ";
    }
    const text = line.text === "" || line.text.endsWith(" ") ? run.text.trimStart() : run.text;
    line.pieces.push({
      start: line.text.length,
      end: line.text.length + text.length,
      box: run.box,
      upright: run.upright,
      edges: characterEdges(text, run.box),
    });
    line.text += text;
    lineEnded = run.endsLine;
  }
  return lines;
}

/** Whether a line is a heading like "E D U C AT I O N", whose lone R is not the language. */
function isLetterSpaced(text: string): boolean {
  // A black box over part of the heading leaves the other letters. Lone digits and signs do not count.
  const groups = text.split(/[ \u2588]+/).filter((group) => group !== "" && !/^[\d&:/\u2013-]$/.test(group));
  const loneLetters = groups.filter((group) => group.length === 1).length;
  return (
    groups.every((group) => /^\p{Lu}{1,3}$/u.test(group)) &&
    (groups.length >= 5 ? loneLetters >= 3 : loneLetters === 4)
  );
}

/** The text of the page, one line of the page per line. A letter-spaced heading is left empty. */
export function pageText(lines: readonly TextLine[]): string {
  return lines.map((line) => (isLetterSpaced(line.text) ? "" : line.text)).join("\n");
}

/** The box around characters `start` to `end` of a line, or null when no run holds them. */
export function rangeBox(line: TextLine, start: number, end: number): Box | null {
  const parts: Box[] = [];
  for (const piece of line.pieces) {
    const from = Math.max(start, piece.start);
    const to = Math.min(end, piece.end);
    if (from >= to) continue;
    const left = piece.edges[from - piece.start];
    const right = piece.edges[to - piece.start];
    if (!piece.upright || left === undefined || right === undefined) {
      parts.push(piece.box);
    } else {
      parts.push({ x: left, y: piece.box.y, width: right - left, height: piece.box.height });
    }
  }
  return unionBox(parts);
}

function isWholeWord(text: string, start: number, end: number): boolean {
  return !WORD_CHARACTER.test(text.charAt(start - 1)) && !WORD_CHARACTER.test(text.charAt(end));
}

/** The highest place where the page writes this term as a whole word, or null when it does not. */
export function termBox(label: string, lines: readonly TextLine[]): Box | null {
  if (label === "") return null;
  let highest: Box | null = null;
  for (const line of lines) {
    if (isLetterSpaced(line.text)) continue;
    for (let at = line.text.indexOf(label); at !== -1; at = line.text.indexOf(label, at + 1)) {
      if (!isWholeWord(line.text, at, at + label.length)) continue;
      const box = rangeBox(line, at, at + label.length);
      // A reader who did not scroll as far as the highest one has seen none of them.
      if (box !== null && (highest === null || box.y < highest.y)) highest = box;
    }
  }
  return highest;
}
