// Reads a finished demo page back from its SVG and lists everything wrong with it.

import { matchTerms } from "../../shared/terms.ts";
import type { DemoPage } from "../../convex/demo/types.ts";

type Printed = { text: string; x: number; y: number; width: number; size: number };

const MOST_BYTES = 25_000;
const TOLERANCE = 0.05; // points

function readSvg(svg: string): Printed[] {
  const printed: Printed[] = [];
  let size = 0;
  for (const [, group, x, y, width, text] of svg.matchAll(
    /<g font-size="([\d.]+)"|<text x="([\d.]+)" y="([\d.]+)" textLength="([\d.]+)"[^>]*>([^<]*)<\/text>/g,
  )) {
    if (group !== undefined) {
      size = Number(group);
      continue;
    }
    const plain = (text ?? "").replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
    printed.push({ text: plain, x: Number(x), y: Number(y), width: Number(width), size });
  }
  return printed;
}

function touch(one: Printed, other: Printed): boolean {
  return (
    one.x + TOLERANCE < other.x + other.width &&
    other.x + TOLERANCE < one.x + one.width &&
    one.y - 0.72 * one.size < other.y + 0.21 * other.size &&
    other.y - 0.72 * other.size < one.y + 0.21 * one.size
  );
}

export function problemsWith(page: DemoPage): string[] {
  const problems: string[] = [];
  const printed = readSvg(page.svg);
  const bytes = Buffer.byteLength(page.svg);
  if (bytes > MOST_BYTES) problems.push(`The SVG is ${bytes} bytes.`);
  if (printed.length !== page.svg.split("<text ").length - 1) problems.push("Some text was not read back.");

  printed.forEach((piece, index) => {
    if (
      piece.x < 0 ||
      piece.x + piece.width > page.width ||
      piece.y - piece.size < 0 ||
      piece.y + 0.3 * piece.size > page.height
    ) {
      problems.push(`Off the page: "${piece.text}"`);
    }
    for (const other of printed.slice(index + 1)) {
      if (touch(piece, other)) problems.push(`"${piece.text}" runs into "${other.text}"`);
    }
  });

  const pageText = printed.map((piece) => piece.text).join("\n");
  // Joined with spaces as well, so a term broken over two lines is still found.
  const runningText = pageText.replaceAll("\n", " ");
  const absent = (label: string): boolean =>
    matchTerms([label], pageText).length === 0 &&
    matchTerms([label], runningText).length === 0 &&
    !runningText.toLowerCase().includes(label.toLowerCase());

  for (const { label, kind, box } of page.terms) {
    if (kind === "decoy") {
      if (box !== undefined) problems.push(`The decoy "${label}" has a box.`);
      if (!absent(label)) problems.push(`The decoy "${label}" is on the page.`);
      continue;
    }
    if (box === undefined) {
      problems.push(`"${label}" has no box.`);
      continue;
    }
    const left = box.x * page.width;
    const right = left + box.width * page.width;
    const top = box.y * page.height;
    const bottom = top + box.height * page.height;
    const underBox = printed.some(
      (piece) =>
        piece.text === label &&
        Math.abs(piece.x - left) < TOLERANCE &&
        Math.abs(piece.x + piece.width - right) < TOLERANCE &&
        top <= piece.y - 0.72 * piece.size &&
        bottom >= piece.y + 0.21 * piece.size &&
        bottom - top < 1.2 * piece.size,
    );
    if (!underBox) problems.push(`The box for "${label}" is not on its words.`);
  }
  for (const label of page.missingTerms) {
    if (!absent(label)) problems.push(`"${label}" is listed as missing but is on the page.`);
  }
  return problems;
}
