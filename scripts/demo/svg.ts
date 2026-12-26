// Writes a laid-out page as SVG.

import { textWidth } from "./layout.ts";
import type { Layout, Line, Style } from "./layout.ts";

export type Box = { x: number; y: number; width: number; height: number };

type Piece = { text: string; x: number; width: number };
type Marked = { label: string; line: Line; start: number };

const fontFamilies = {
  sans: "Helvetica, Arial, 'Liberation Sans', sans-serif",
  serif: "Times, 'Times New Roman', 'Liberation Serif', serif",
};
// How far a mark reaches above and below the baseline, as multiples of the text size.
export const ABOVE_BASELINE = 0.8;
export const BELOW_BASELINE = 0.24;

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

export function fraction(value: number, whole: number): number {
  return Math.round((value / whole) * 1e5) / 1e5;
}

function grey(tint: number): string {
  const channel = Math.round(255 * (1 - tint)).toString(16).padStart(2, "0");
  return `#${channel}${channel}${channel}`;
}

function escapeText(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function isWholeWord(text: string, start: number, end: number): boolean {
  const wordCharacter = /[\p{L}\p{N}]/u;
  return !wordCharacter.test(text.charAt(start - 1)) && !wordCharacter.test(text.charAt(end));
}

// The first line that says the label as whole words.
function findLabel(layout: Layout, label: string): Marked {
  for (const line of layout.lines) {
    for (let at = line.text.indexOf(label); at !== -1; at = line.text.indexOf(label, at + 1)) {
      if (isWholeWord(line.text, at, at + label.length)) return { label, line, start: at };
    }
  }
  throw new Error(`No single line says "${label}". Reword the page so it does not wrap there.`);
}

// Cuts a line so that every marked label is a piece with its own position and length.
function piecesOf(layout: Layout, line: Line, marks: readonly Marked[]): Piece[] {
  const cuts = [0, line.text.length];
  for (const mark of marks) cuts.push(mark.start, mark.start + mark.label.length);
  cuts.sort((one, other) => one - other);
  const pieces: Piece[] = [];
  for (let index = 1; index < cuts.length; index++) {
    const raw = line.text.slice(cuts[index - 1], cuts[index]);
    const text = raw.trim();
    if (text === "") continue;
    const start = cuts[index - 1]! + raw.indexOf(text);
    pieces.push({
      text,
      x: line.x + textWidth(line.text.slice(0, start), layout.face, line.style),
      width: textWidth(text, layout.face, line.style),
    });
  }
  return pieces;
}

function styleAttributes(style: Style): string {
  const attributes = [`font-size="${style.size}"`];
  if (style.bold === true) attributes.push('font-weight="700"');
  if (style.italic === true) attributes.push('font-style="italic"');
  if (style.grey === true) attributes.push('fill="#555555"');
  return attributes.join(" ");
}

// The page, and for each label the box around its words as fractions of the page.
export function drawPage(layout: Layout, labels: readonly string[]): { svg: string; boxes: Box[] } {
  const marks = labels.map((label) => findLabel(layout, label));
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${layout.width}" height="${layout.height}" viewBox="0 0 ${layout.width} ${layout.height}">`,
    `<rect width="${layout.width}" height="${layout.height}" fill="#ffffff"/>`,
  ];
  for (const { x, y, width, height, tint } of layout.blocks) {
    parts.push(
      `<rect x="${round(x)}" y="${round(y)}" width="${round(width)}" height="${round(height)}" fill="${grey(tint)}"/>`,
    );
  }
  parts.push(`<g fill="#1a1a1a" font-family="${fontFamilies[layout.face]}">`);
  for (const { x, y, radius } of layout.dots) {
    parts.push(`<circle cx="${round(x)}" cy="${round(y)}" r="${round(radius)}"/>`);
  }
  let openStyle = "";
  for (const line of layout.lines) {
    const style = styleAttributes(line.style);
    if (style !== openStyle) {
      if (openStyle !== "") parts.push("</g>");
      parts.push(`<g ${style}>`);
      openStyle = style;
    }
    for (const piece of piecesOf(layout, line, marks.filter((mark) => mark.line === line))) {
      // Fixed lengths keep the words under their boxes whichever font the reader has.
      parts.push(
        `<text x="${round(piece.x)}" y="${round(line.y)}" textLength="${round(piece.width)}" lengthAdjust="spacingAndGlyphs">${escapeText(piece.text)}</text>`,
      );
    }
  }
  parts.push("</g>", "</g>", "</svg>");

  const boxes = marks.map(({ label, line, start }) => {
    const { size } = line.style;
    const x = line.x + textWidth(line.text.slice(0, start), layout.face, line.style);
    return {
      x: fraction(x, layout.width),
      y: fraction(line.y - ABOVE_BASELINE * size, layout.height),
      width: fraction(textWidth(label, layout.face, line.style), layout.width),
      height: fraction((ABOVE_BASELINE + BELOW_BASELINE) * size, layout.height),
    };
  });
  return { svg: parts.join("\n"), boxes };
}
