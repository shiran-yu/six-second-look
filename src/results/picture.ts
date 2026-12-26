// The blank page with what stuck, as a picture to send. It is drawn in the browser and goes nowhere.

import { fittingSize, labelPlaces } from "./labelPlaces.ts";
import type { StuckLabel } from "./StuckLabels.tsx";

// The colours of tokens.css. A canvas cannot read them, and a picture has no dark mode.
const DESK = "#1c5041";
const DESK_INK = "#f3f6f4";
const DESK_INK_SOFT = "#c9dad2";
const PAPER = "#ffffff";
const INK = "#14171a";
const TEXT = '"Atkinson Hyperlegible Next", system-ui, sans-serif';

const WIDTH = 1080;
const HEIGHT = 1350;
const MARGIN = 64;
const HEADING = 60; // px, and the rest follows from it
const LABEL_SIZE = 0.06; // a share of the paper's width, a little more than on screen

export interface StuckPicture {
  heading: string;
  /** The line at the foot, before the address. */
  foot: string;
  terms: readonly StuckLabel[];
  pageWidth: number;
  pageHeight: number;
}

/** Words on as many lines as they need. `widthOf` measures a line. */
export function wrapped(text: string, most: number, widthOf: (line: string) => number): string[] {
  const lines: string[] = [];
  for (const word of text.split(" ")) {
    const line = lines.at(-1);
    if (line !== undefined && widthOf(`${line} ${word}`) <= most) lines[lines.length - 1] = `${line} ${word}`;
    else lines.push(word);
  }
  return lines;
}

/** Short key for the footer of a saved picture when list-only picks are present. */
export function pictureLegend(terms: readonly Pick<StuckLabel, "tone">[]): string | null {
  const hasPicked = terms.some((term) => term.tone === "picked");
  if (!hasPicked) return null;
  const hasColdRecall = terms.some(
    (term) => term.tone === undefined || term.tone === "remembered" || term.tone === "untested",
  );
  return hasColdRecall
    ? "Solid yellow: named from memory. Dashed box: picked from the list."
    : "Dashed box: picked from the list only.";
}

export async function drawPicture(picture: StuckPicture): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const pen = canvas.getContext("2d");
  if (pen === null) throw new Error("This browser cannot draw a picture.");
  await document.fonts.load(`700 ${HEADING}px ${TEXT}`).catch(() => undefined); // another font will do

  const hasPicked = picture.terms.some((term) => term.tone === "picked");
  const hasColdRecall = picture.terms.some(
    (term) => term.tone === undefined || term.tone === "remembered" || term.tone === "untested",
  );

  pen.fillStyle = DESK;
  pen.fillRect(0, 0, WIDTH, HEIGHT);
  pen.textBaseline = "alphabetic";
  pen.fillStyle = DESK_INK;
  pen.font = `700 ${HEADING}px ${TEXT}`;
  const lines = wrapped(picture.heading, WIDTH - 2 * MARGIN, (line) => pen.measureText(line).width);
  lines.forEach((line, index) => pen.fillText(line, MARGIN, MARGIN + HEADING * (0.85 + index * 1.15)));

  const top = MARGIN + HEADING * 1.15 * lines.length + 36;
  const bottom = HEIGHT - MARGIN - (hasPicked ? 112 : 64);
  const ratio = picture.pageWidth / picture.pageHeight;
  const width = Math.min(WIDTH - 2 * MARGIN, (bottom - top) * ratio);
  const height = width / ratio;
  const left = (WIDTH - width) / 2;
  pen.fillStyle = PAPER;
  pen.fillRect(left, top, width, height);

  const share = fittingSize(picture.terms, ratio, LABEL_SIZE);
  for (const place of labelPlaces(picture.terms, ratio, share)) {
    const size = place.size * width;
    const x = left + place.x * width;
    const y = top + place.y * height;
    pen.font = `600 ${size}px ${TEXT}`;
    const written = Math.min(pen.measureText(place.label).width, width * 0.9);
    if (place.tone === "untested") {
      pen.fillStyle = "rgb(255 229 0 / 0.48)"; // as .mark--untested
      pen.fillRect(x, y + size * 0.1, written + size * 0.6, size * 1.22);
      pen.fillStyle = INK;
      pen.fillRect(x, y + size * 1.32, written + size * 0.6, 3);
    } else if (place.tone === "picked") {
      const boxW = written + size * 0.6;
      const boxH = size * 1.25;
      const boxY = y + size * 0.1;
      const alpha = Math.min(1, Math.max(0.25, place.strength)) * 0.65 + 0.35;
      pen.fillStyle = `rgb(243 231 201 / ${alpha})`; // as .mark--picked
      pen.fillRect(x, boxY, boxW, boxH);
      pen.save();
      pen.strokeStyle = "#8a6d1d";
      pen.lineWidth = Math.max(2, Math.round(size * 0.055));
      pen.setLineDash([Math.max(6, size * 0.18), Math.max(4, size * 0.12)]);
      pen.strokeRect(x + 1, boxY + 1, boxW - 2, boxH - 2);
      pen.restore();
    } else if (place.tone === "sample") {
      pen.fillStyle = "#d9dde2"; // as .mark--sample
      pen.fillRect(x, y + size * 0.1, written + size * 0.6, size * 1.25);
    } else {
      pen.fillStyle = `rgb(255 229 0 / ${Math.min(1, Math.max(0.25, place.strength))})`;
      const [right, high, tip] = [x + written + size * 0.6, size * 1.25, size * 0.28]; // as .mark--remembered
      pen.beginPath();
      pen.moveTo(x + tip, y + size * 0.1);
      pen.lineTo(right, y + size * 0.1 + high * 0.07);
      pen.lineTo(right - tip, y + size * 0.1 + high);
      pen.lineTo(x, y + size * 0.1 + high * 0.93);
      pen.fill();
    }
    pen.fillStyle = place.tone === "sample" ? "#4a5159" : INK;
    pen.fillText(place.label, x + size * 0.3, y + size * 1.06, written);

    if (place.note === undefined) continue;
    pen.font = `600 ${size * 0.62}px ${TEXT}`;
    const noteWidth = pen.measureText(place.note).width + size * 0.5;
    const noteX =
      place.noteSide === "left" ? x - noteWidth - 8 : place.noteSide === "right" ? x + written + size * 0.6 + 8 : x;
    const noteY = place.noteSide === "above" ? y - size * 0.85 : y + size * 0.25;
    pen.fillStyle = INK;
    pen.fillRect(noteX, noteY, noteWidth, size * 0.9);
    pen.fillStyle = PAPER;
    pen.fillText(place.note, noteX + size * 0.25, noteY + size * 0.67);
  }

  if (hasPicked) {
    const legendY = HEIGHT - MARGIN - 48;
    pen.font = `500 26px ${TEXT}`;
    let cursor = MARGIN;
    if (hasColdRecall) {
      pen.fillStyle = "#ffe500";
      pen.beginPath();
      pen.moveTo(cursor + 4, legendY - 19);
      pen.lineTo(cursor + 28, legendY - 17);
      pen.lineTo(cursor + 24, legendY + 1);
      pen.lineTo(cursor, legendY - 1);
      pen.fill();
      cursor += 38;
      pen.fillStyle = DESK_INK;
      const coldText = "Named from memory";
      pen.fillText(coldText, cursor, legendY);
      cursor += pen.measureText(coldText).width + 36;
    }
    pen.fillStyle = "#f3e7c9";
    pen.fillRect(cursor, legendY - 19, 26, 20);
    pen.save();
    pen.strokeStyle = "#8a6d1d";
    pen.lineWidth = 2;
    pen.setLineDash([5, 3]);
    pen.strokeRect(cursor + 1, legendY - 18, 24, 18);
    pen.restore();
    cursor += 36;
    pen.fillStyle = DESK_INK_SOFT;
    pen.fillText(hasColdRecall ? "Picked from the list" : "Picked from the list only", cursor, legendY);
  }

  pen.font = `500 30px ${TEXT}`;
  pen.fillStyle = DESK_INK_SOFT;
  pen.fillText(picture.foot, MARGIN, HEIGHT - MARGIN);
  pen.fillStyle = DESK_INK;
  pen.textAlign = "right";
  pen.fillText(window.location.host, WIDTH - MARGIN, HEIGHT - MARGIN);

  return await new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob === null ? reject(new Error("The picture is empty.")) : resolve(blob)), "image/png");
  });
}
