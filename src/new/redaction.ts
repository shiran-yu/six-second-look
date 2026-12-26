// Finds contact details by pattern and takes covered text out of what is read for terms.
// Names are not found: no pattern can tell a name from any other capitalised words.

import { boxesOverlap, containsPoint, cropToPage, growBox, widenToGaps } from "./boxes.ts";
import type { Box, Pixels } from "./boxes.ts";
import { rangeBox } from "./pageText.ts";
import type { TextLine } from "./pageText.ts";

export type PrivateKind = "email" | "phone" | "link" | "address";

export interface PrivateSpan {
  start: number;
  end: number;
  kind: PrivateKind;
}

export interface PrivateBox {
  kind: PrivateKind;
  box: Box;
}

/** Stands in the text for a character under a box. It is not a letter, so it ends a term. */
export const COVERED = "\u2588";

const EMAIL = /[\p{L}\p{N}._%+-]+ ?@ ?[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu;

const PHONE = /(?<![\p{L}\p{N}.,])\+?\(?\d[\d ().\-\u2013]{6,20}\d(?![\p{L}\p{N}])/gu;
const FEWEST_PHONE_DIGITS = 9;
const MOST_PHONE_DIGITS = 15;

const WEB_ADDRESS = /(?:https?:\/\/|www\.)[^\s<>"]+/giu;
const PROFILE_SITE =
  /(?<![\p{L}\p{N}@.])(?:linkedin|github|gitlab|behance|dribbble|medium|twitter|x|instagram|facebook)\.com\/[^\s<>"]+/giu;
// Lower case only: "ASP.NET" is a skill, "janedoe.net" is a site.
const BARE_DOMAIN =
  /(?<![\p{L}\p{N}@.\/-])(?:[a-z0-9-]+\.)+(?:com|org|net|io|dev|app|ai|info|xyz|tech|page|site|design|studio|art|edu|me|co|ca|ie|uk|de|fr|nl|eu|au)(?![\p{L}\p{N}-])(?:\/[^\s<>"]*)?/gu;
const LONE_HANDLE = /(?<=^\s*)@[\p{L}\p{N}._-]{2,}(?=\s*$)/gu;
// Tools and employers that are written like a web address.
const notLinks: ReadonlySet<string> = new Set([
  "socket.io",
  "draw.io",
  "asp.net",
  "vb.net",
  "ado.net",
  "ml.net",
  "salesforce.com",
  "monday.com",
  "booking.com",
]);

const STREET_KINDS =
  "Street|St|Road|Rd|Avenue|Ave|Lane|Ln|Drive|Dr|Boulevard|Blvd|Way|Court|Ct|Place|Pl|Close|Crescent|Terrace|Square|Gardens|Grove|Parade|Row|Walk|Highway|Hwy|Mews|Cir|Parkway|Pkwy";
const NUMBERED_STREET = `\\d{1,5}[A-Za-z]?,? (?:[A-Z][\\p{L}'\u2019.-]*,? ){1,3}(?:${STREET_KINDS})`;
// Schools, employers and awards end in these too, so "2019 Forest Hill School", "2018/19 Park View Academy"
// and "Band 5 Staff Nurse, Mill View Hospital" are no streets: no year, no level and no comma.
const STREET_KINDS_IN_NAMES = "Vale|Hill|View|Green|Rise|Croft|Quay|Park|Circle|Trail";
const NUMBERED_NAME = `(?<!(?:Year|Band|Level|Grade|Stage) |[/\\u2013-])(?!(?:19|20)\\d\\d\\b)\\d{1,5}[A-Za-z]? (?:[A-Z][\\p{L}'\u2019.-]* ){1,3}(?:${STREET_KINDS_IN_NAMES})`;
const HOME_PARTS = "Flat|Apt|Apartment|Unit|Suite";
// "Flat 2, 14 Queen's Road" and "221B Baker St., Apt 4": a number, capitalised words, a street word.
const STREET = new RegExp(
  `(?<![\\p{L}\\p{N}.])(?:(?:${HOME_PARTS}) \\w+,? )?(?:${NUMBERED_STREET}|${NUMBERED_NAME})\\b\\.?(?:,? (?:${HOME_PARTS}|#) ?\\w+)?`,
  "gu",
);
const POST_BOX = /\bP\.?O\.? Box \d+\b/giu;
const UK_POSTCODE = /\b[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}\b/gu;
const US_STATE_AND_ZIP = /\b[A-Z]{2} \d{5}(?:-\d{4})?\b/gu;

function isYear(digits: string): boolean {
  return /^(?:19|20)\d\d$/.test(digits);
}

// "2019 - 2024" and "01.2019 – 03.2021" are dates: phone numbers are not written with a spaced dash.
function looksLikePhone(written: string): boolean {
  const groups = written.split(/\D+/).filter((group) => group !== "");
  const digitCount = groups.join("").length;
  if (digitCount < FEWEST_PHONE_DIGITS || digitCount > MOST_PHONE_DIGITS) return false;
  if (/ [-\u2013] /.test(written)) return false;
  return !groups.every(isYear);
}

function phoneSpans(text: string): PrivateSpan[] {
  const spans: PrivateSpan[] = [];
  PHONE.lastIndex = 0;
  for (let match = PHONE.exec(text); match !== null; match = PHONE.exec(text)) {
    if (looksLikePhone(match[0])) {
      spans.push({ start: match.index, end: match.index + match[0].length, kind: "phone" });
    } else {
      // A year before the number is not part of it: look again after the first group of digits.
      const firstGroup = /^\D*\d+/.exec(match[0]);
      PHONE.lastIndex = match.index + (firstGroup?.[0].length ?? match[0].length);
    }
  }
  return spans;
}

function linkSpans(text: string): PrivateSpan[] {
  const spans: PrivateSpan[] = [];
  for (const pattern of [WEB_ADDRESS, PROFILE_SITE, BARE_DOMAIN, LONE_HANDLE]) {
    for (const match of text.matchAll(pattern)) {
      const written = match[0].replace(/[.,;:)\]]+$/, "");
      if (pattern === BARE_DOMAIN && notLinks.has(written)) continue;
      spans.push({ start: match.index, end: match.index + written.length, kind: "link" });
    }
  }
  return spans;
}

function spansOf(text: string, pattern: RegExp, kind: PrivateKind): PrivateSpan[] {
  return Array.from(text.matchAll(pattern), (match) => ({
    start: match.index,
    end: match.index + match[0].length,
    kind,
  }));
}

/**
 * Emails, phone numbers, links and street addresses in one line of text, in order.
 * Two finds that share a character become one.
 */
export function privateSpans(text: string): PrivateSpan[] {
  const found = [
    ...spansOf(text, EMAIL, "email"),
    ...phoneSpans(text),
    ...linkSpans(text),
    ...spansOf(text, STREET, "address"),
    ...spansOf(text, POST_BOX, "address"),
    ...spansOf(text, UK_POSTCODE, "address"),
    ...spansOf(text, US_STATE_AND_ZIP, "address"),
  ].sort((one, other) => one.start - other.start || other.end - one.end);

  const merged: PrivateSpan[] = [];
  for (const span of found) {
    const last = merged[merged.length - 1];
    if (last !== undefined && span.start < last.end) last.end = Math.max(last.end, span.end);
    else merged.push({ ...span });
  }
  return merged;
}

/** A box over every contact detail the patterns find, a little larger than the text. */
export function findPrivateBoxes(lines: readonly TextLine[], page: Pixels): PrivateBox[] {
  const boxes: PrivateBox[] = [];
  for (const line of lines) {
    for (const span of privateSpans(line.text)) {
      const around = rangeBox(line, span.start, span.end);
      if (around === null) continue;
      // Character places are estimates, so the drawn page decides where the words really end.
      const words = widenToGaps(page, around, 4 * around.height);
      const box = cropToPage(growBox(words, words.height * 0.15, words.height * 0.1), page);
      if (box.width > 0 && box.height > 0) boxes.push({ kind: span.kind, box });
    }
  }
  return boxes;
}

/** The lines with every character under a box replaced by COVERED. */
export function redactLines(lines: readonly TextLine[], boxes: readonly Box[]): TextLine[] {
  return lines.map((line) => {
    const characters = line.text.split("");
    for (const piece of line.pieces) {
      const turnedAndTouched = !piece.upright && boxes.some((box) => boxesOverlap(box, piece.box));
      const middle = piece.box.y + piece.box.height / 2;
      for (let index = piece.start; index < piece.end; index++) {
        const left = piece.edges[index - piece.start] ?? piece.box.x;
        const right = piece.edges[index - piece.start + 1] ?? piece.box.x + piece.box.width;
        const center = { x: (left + right) / 2, y: middle };
        if (turnedAndTouched || boxes.some((box) => containsPoint(box, center))) {
          characters[index] = COVERED;
        }
      }
    }
    return { text: characters.join(""), pieces: line.pieces };
  });
}

/** Pasted text with every contact detail the patterns find replaced by COVERED. */
export function redactText(text: string): string {
  return text
    .split("\n")
    .map((line) => {
      let redacted = line;
      for (const span of privateSpans(line)) {
        redacted =
          redacted.slice(0, span.start) +
          COVERED.repeat(span.end - span.start) +
          redacted.slice(span.end);
      }
      return redacted;
    })
    .join("\n");
}
