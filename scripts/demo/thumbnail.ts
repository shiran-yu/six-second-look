// A thumbnail that shows where the print is and none of the words: 40 grey pixels across.

import { crc32, deflateSync } from "node:zlib";
import type { Layout } from "./layout.ts";

const WIDTH = 40;
const X_HEIGHT = 0.6; // of the text size
const INK = 0.55; // share of a line of print that is ink
const BOLD_INK = 0.75;

type Area = { x: number; y: number; width: number; height: number; ink: number };

function chunk(type: string, data: Uint8Array): Buffer {
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const framed = Buffer.alloc(body.length + 8);
  framed.writeUInt32BE(data.length, 0);
  body.copy(framed, 4);
  framed.writeUInt32BE(crc32(body), body.length + 4);
  return framed;
}

// 8-bit greyscale PNG.
function encodePng(pixels: Uint8Array, width: number, height: number): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bits per pixel; the zeros after it mean greyscale, no interlacing
  const rows = Buffer.alloc((width + 1) * height); // each row starts with filter 0
  for (let row = 0; row < height; row++) {
    rows.set(pixels.subarray(row * width, (row + 1) * width), row * (width + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows, { level: 9 })),
    chunk("IEND", new Uint8Array()),
  ]);
}

function overlap(start: number, end: number, otherStart: number, otherEnd: number): number {
  return Math.max(0, Math.min(end, otherEnd) - Math.max(start, otherStart));
}

export function drawThumbnail(layout: Layout): string {
  const cell = layout.width / WIDTH; // points per pixel
  const height = Math.round(layout.height / cell);
  const areas: Area[] = [
    ...layout.blocks.map(({ x, y, width, height: blockHeight, tint }) => ({
      x,
      y,
      width,
      height: blockHeight,
      ink: tint,
    })),
    ...layout.lines.map(({ x, y, width, style }) => ({
      x,
      y: y - X_HEIGHT * style.size,
      width,
      height: X_HEIGHT * style.size,
      ink: style.bold === true ? BOLD_INK : INK,
    })),
  ];
  const pixels = new Uint8Array(WIDTH * height);
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < WIDTH; column++) {
      const left = column * cell;
      const top = row * cell;
      let ink = 0;
      for (const area of areas) {
        const covered =
          overlap(left, left + cell, area.x, area.x + area.width) *
          overlap(top, top + cell, area.y, area.y + area.height);
        ink += (covered / (cell * cell)) * area.ink;
      }
      pixels[row * WIDTH + column] = Math.round(255 * (1 - Math.min(1, ink)));
    }
  }
  return `data:image/png;base64,${encodePng(pixels, WIDTH, height).toString("base64")}`;
}
