// Turns the chosen file into a picture of page one and, for a PDF, the text on it.
// Everything here runs in the browser.

import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import { hasVisibleInk } from "./boxes.ts";
import type { Box } from "./boxes.ts";
import { drawingContext, newCanvas } from "./canvas.ts";
import { linesFromRuns, pageText, runFromItem } from "./pageText.ts";
import type { TextLine, TextRun } from "./pageText.ts";
import { PageProblem } from "./problem.ts";
import { findPrivateBoxes } from "./redaction.ts";

const MOST_FILE_BYTES = 10 * 1024 * 1024;
const PAGE_WIDTH = 1000;
const TALLEST_PAGE = 2000;
const NARROWEST_IMAGE = 500;
// A scan can carry a stray word or a page number.
const FEWEST_TEXT_CHARACTERS = 40;

export interface ReadPage {
  picture: HTMLCanvasElement;
  /** Null when the file has no text of its own. */
  lines: TextLine[] | null;
  /** Contact details found by pattern. */
  privateBoxes: Box[];
  pageCount: number;
}

function scaleToFit(width: number, height: number): number {
  return Math.min(PAGE_WIDTH / width, TALLEST_PAGE / height);
}

async function loadPdfReader() {
  try {
    // The legacy build also runs in browsers a few versions old.
    const reader = await import("pdfjs-dist/legacy/build/pdf.mjs");
    reader.GlobalWorkerOptions.workerSrc = workerUrl;
    return reader;
  } catch {
    throw new PageProblem("The PDF reader did not load. Check your connection and try again.");
  }
}

async function readPdf(file: File): Promise<ReadPage> {
  const reader = await loadPdfReader();
  const loading = reader.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const pdf = await loading.promise;
    const page = await pdf.getPage(1);
    const actualSize = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: scaleToFit(actualSize.width, actualSize.height) });
    const picture = newCanvas(viewport.width, viewport.height);
    await page.render({ canvas: picture, viewport }).promise;
    const pixels = drawingContext(picture).getImageData(0, 0, picture.width, picture.height);

    const runs: TextRun[] = [];
    for (const item of (await page.getTextContent()).items) {
      if (!("str" in item)) continue;
      const run = runFromItem(item, viewport.transform, viewport.scale);
      if (run === null) continue;
      // Hidden text would become a term that no reviewer can see.
      if (run.text.trim() !== "" && !hasVisibleInk(pixels, run.box)) continue;
      runs.push(run);
    }
    const lines = linesFromRuns(runs);
    const hasText = pageText(lines).length >= FEWEST_TEXT_CHARACTERS;
    return {
      picture,
      lines: hasText ? lines : null,
      privateBoxes: findPrivateBoxes(lines, pixels).map((found) => found.box),
      pageCount: pdf.numPages,
    };
  } catch (error) {
    if (error instanceof PageProblem) throw error;
    if (error instanceof reader.PasswordException) {
      throw new PageProblem(
        "This PDF is locked with a password. Save a copy without the password and choose that one.",
      );
    }
    throw new PageProblem(
      "This PDF could not be read. Export it again, or use a picture of the page.",
    );
  } finally {
    await loading.destroy();
  }
}

async function readImage(file: File): Promise<ReadPage> {
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file);
  } catch {
    throw new PageProblem("This picture could not be opened. Use a PNG, JPEG or WebP file.");
  }
  try {
    if (image.width < NARROWEST_IMAGE) {
      throw new PageProblem(
        `This picture is too small to read. Use one that is at least ${NARROWEST_IMAGE} pixels wide.`,
      );
    }
    const scale = Math.min(1, scaleToFit(image.width, image.height));
    const picture = newCanvas(image.width * scale, image.height * scale);
    const context = drawingContext(picture);
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, picture.width, picture.height);
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, picture.width, picture.height);
    return { picture, lines: null, privateBoxes: [], pageCount: 1 };
  } finally {
    image.close();
  }
}

/** Throws a PageProblem when the file cannot be used. */
export async function readPage(file: File): Promise<ReadPage> {
  if (file.size > MOST_FILE_BYTES) {
    throw new PageProblem("This file is over 10 MB. Export a smaller PDF, or use a picture of page one.");
  }
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) return readPdf(file);
  if (file.type.startsWith("image/")) return readImage(file);
  throw new PageProblem(
    "Choose a PDF or a picture. A Word or Google document has to be saved as a PDF first.",
  );
}
