// Rectangles on the page. The unit is one pixel of the page image, unless a name says fractions.

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PageSize {
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

/** What getImageData returns: four bytes per pixel, row by row. */
export interface Pixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/** The smallest box that holds all of these, or null when there are none. */
export function unionBox(boxes: readonly Box[]): Box | null {
  const first = boxes[0];
  if (first === undefined) return null;
  let left = first.x;
  let top = first.y;
  let right = first.x + first.width;
  let bottom = first.y + first.height;
  for (const box of boxes) {
    left = Math.min(left, box.x);
    top = Math.min(top, box.y);
    right = Math.max(right, box.x + box.width);
    bottom = Math.max(bottom, box.y + box.height);
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** The box with two opposite corners at these points. */
export function boxBetween(one: Point, other: Point): Box {
  return {
    x: Math.min(one.x, other.x),
    y: Math.min(one.y, other.y),
    width: Math.abs(one.x - other.x),
    height: Math.abs(one.y - other.y),
  };
}

export function growBox(box: Box, sideways: number, upAndDown: number): Box {
  return {
    x: box.x - sideways,
    y: box.y - upAndDown,
    width: box.width + 2 * sideways,
    height: box.height + 2 * upAndDown,
  };
}

/** The part of the box that is on the page. Width or height is zero when none of it is. */
export function cropToPage(box: Box, page: PageSize): Box {
  const left = Math.min(page.width, Math.max(0, box.x));
  const top = Math.min(page.height, Math.max(0, box.y));
  const right = Math.min(page.width, Math.max(0, box.x + box.width));
  const bottom = Math.min(page.height, Math.max(0, box.y + box.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** The same box, slid back onto the page. A box larger than the page is cut to fit. */
export function slideOntoPage(box: Box, page: PageSize): Box {
  const width = Math.min(box.width, page.width);
  const height = Math.min(box.height, page.height);
  return {
    x: Math.min(page.width - width, Math.max(0, box.x)),
    y: Math.min(page.height - height, Math.max(0, box.y)),
    width,
    height,
  };
}

export function containsPoint(box: Box, point: Point): boolean {
  return (
    point.x >= box.x &&
    point.x <= box.x + box.width &&
    point.y >= box.y &&
    point.y <= box.y + box.height
  );
}

export function boxesOverlap(one: Box, other: Box): boolean {
  return (
    one.x < other.x + other.width &&
    other.x < one.x + one.width &&
    one.y < other.y + other.height &&
    other.y < one.y + one.height
  );
}

/** The box as fractions of the page width and height, cut to the page. */
export function asFractions(box: Box, page: PageSize): Box {
  const onPage = cropToPage(box, page);
  return {
    x: onPage.x / page.width,
    y: onPage.y / page.height,
    width: onPage.width / page.width,
    height: onPage.height / page.height,
  };
}

/** The pixel rows and columns a painted box fills: whole pixels, never less than the box. */
export function paintedPixels(box: Box, page: PageSize): Box {
  const onPage = cropToPage(box, page);
  const left = Math.floor(onPage.x);
  const top = Math.floor(onPage.y);
  return {
    x: left,
    y: top,
    width: Math.ceil(onPage.x + onPage.width) - left,
    height: Math.ceil(onPage.y + onPage.height) - top,
  };
}

// Brightness steps, out of 255, between the lightest and darkest pixel of readable print.
const LEAST_CONTRAST = 40;

/**
 * Whether anything can be seen inside the box. White text on white paper, and text the
 * file marks as invisible, leave every pixel the same.
 */
export function hasVisibleInk(pixels: Pixels, box: Box): boolean {
  const area = paintedPixels(box, pixels);
  let lightest = 0;
  let darkest = 255;
  for (let row = area.y; row < area.y + area.height; row++) {
    for (let column = area.x; column < area.x + area.width; column++) {
      const at = (row * pixels.width + column) * 4;
      const brightness =
        ((pixels.data[at] ?? 0) + (pixels.data[at + 1] ?? 0) + (pixels.data[at + 2] ?? 0)) / 3;
      lightest = Math.max(lightest, brightness);
      darkest = Math.min(darkest, brightness);
      if (lightest - darkest >= LEAST_CONTRAST) return true;
    }
  }
  return false;
}

// Letters of one word stand closer together than this many blank columns; words do not.
const BLANK_COLUMNS_BETWEEN_WORDS = 3;

function edgeInGap(pixels: Pixels, box: Box, edge: number, outward: 1 | -1, reach: number): number {
  const isBlank = (column: number) =>
    !hasVisibleInk(pixels, { x: column, y: box.y, width: 1, height: box.height });
  const firstOutside = outward === 1 ? edge : edge - 1;

  let blankColumns = 0;
  while (
    blankColumns < BLANK_COLUMNS_BETWEEN_WORDS &&
    isBlank(firstOutside - outward * (blankColumns + 1))
  ) {
    blankColumns++;
  }
  let lastWithInk = firstOutside - outward * (blankColumns + 1);
  if (blankColumns === BLANK_COLUMNS_BETWEEN_WORDS) return edge;

  for (let step = 0; step < reach; step++) {
    const column = firstOutside + outward * step;
    if (isBlank(column)) {
      blankColumns++;
    } else {
      blankColumns = 0;
      lastWithInk = column;
    }
    if (blankColumns === BLANK_COLUMNS_BETWEEN_WORDS) {
      const inkEdge = outward === 1 ? lastWithInk + 1 : lastWithInk;
      return outward === 1 ? Math.max(edge, inkEdge) : Math.min(edge, inkEdge);
    }
  }
  return edge;
}

/**
 * Widens a box until both sides stand in a gap between words, so that no letter is half
 * covered. A side with no gap within `reach` pixels stays where it is.
 */
export function widenToGaps(pixels: Pixels, box: Box, reach: number): Box {
  const left = edgeInGap(pixels, box, Math.floor(box.x), -1, reach);
  const right = edgeInGap(pixels, box, Math.ceil(box.x + box.width), 1, reach);
  return { x: left, y: box.y, width: right - left, height: box.height };
}
