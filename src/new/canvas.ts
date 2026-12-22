import { paintedPixels } from "./boxes.ts";
import type { Box } from "./boxes.ts";
import { PageProblem } from "./problem.ts";

const COVER_COLOUR = "#14171a";
const MOST_BYTES = 150_000;
const QUALITIES = [0.9, 0.8, 0.7, 0.6, 0.5, 0.4];
const SHRINK_STEPS = [1, 0.8, 0.65];
const BLUR_WIDTH = 40;

export interface PageImage {
  blob: Blob;
  width: number;
  height: number;
  blurDataUrl: string;
}

export function newCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

export function drawingContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext("2d");
  if (context === null) {
    throw new PageProblem("This browser could not draw the page. Close some tabs and try again.");
  }
  return context;
}

/** Draws the page and paints every box into its pixels. What was under a box is gone. */
export function paintCoveredPage(
  canvas: HTMLCanvasElement,
  page: HTMLCanvasElement,
  boxes: readonly Box[],
): void {
  if (canvas.width !== page.width) canvas.width = page.width;
  if (canvas.height !== page.height) canvas.height = page.height;
  const context = drawingContext(canvas);
  context.drawImage(page, 0, 0);
  context.fillStyle = COVER_COLOUR;
  for (const box of boxes) {
    const { x, y, width, height } = paintedPixels(box, page);
    context.fillRect(x, y, width, height);
  }
}

function resized(source: HTMLCanvasElement, width: number): HTMLCanvasElement {
  const canvas = newCanvas(width, (source.height * width) / source.width);
  const context = drawingContext(canvas);
  context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function encode(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

async function encodeSmall(canvas: HTMLCanvasElement): Promise<Blob | null> {
  let type = "image/webp";
  for (const quality of QUALITIES) {
    let blob = await encode(canvas, type, quality);
    if (blob !== null && blob.type !== type && blob.size > MOST_BYTES) {
      // Safari cannot write WebP and hands back a PNG. A large one is written as JPEG instead.
      type = "image/jpeg";
      blob = await encode(canvas, type, quality);
    }
    if (blob !== null && blob.size <= MOST_BYTES) return blob;
  }
  return null;
}

/** The covered page as one small image file, and a thumbnail too small to read. */
export async function exportPage(
  page: HTMLCanvasElement,
  boxes: readonly Box[],
): Promise<PageImage> {
  const covered = newCanvas(page.width, page.height);
  paintCoveredPage(covered, page, boxes);
  const blurDataUrl = resized(covered, BLUR_WIDTH).toDataURL("image/jpeg", 0.7);

  for (const step of SHRINK_STEPS) {
    const canvas = step === 1 ? covered : resized(covered, covered.width * step);
    const blob = await encodeSmall(canvas);
    if (blob !== null) return { blob, width: canvas.width, height: canvas.height, blurDataUrl };
  }
  throw new PageProblem("This page has too much detail to send. Try a version with fewer pictures.");
}
