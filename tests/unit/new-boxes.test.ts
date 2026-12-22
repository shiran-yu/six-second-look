import assert from "node:assert/strict";
import { test } from "node:test";
import {
  asFractions,
  boxBetween,
  boxesOverlap,
  containsPoint,
  cropToPage,
  growBox,
  hasVisibleInk,
  paintedPixels,
  slideOntoPage,
  unionBox,
  widenToGaps,
} from "../../src/new/boxes.ts";
import type { Box, Pixels } from "../../src/new/boxes.ts";

const page = { width: 1000, height: 1400 };

// A white image with one dark rectangle of "print".
function whitePageWithInk(ink: Box | null, inkBrightness = 20): Pixels {
  const width = 60;
  const height = 40;
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  if (ink !== null) {
    for (let row = ink.y; row < ink.y + ink.height; row++) {
      for (let column = ink.x; column < ink.x + ink.width; column++) {
        data.fill(inkBrightness, (row * width + column) * 4, (row * width + column) * 4 + 3);
      }
    }
  }
  return { data, width, height };
}

test("unionBox holds every box and is null for none", () => {
  assert.equal(unionBox([]), null);
  assert.deepEqual(
    unionBox([
      { x: 10, y: 20, width: 30, height: 10 },
      { x: 35, y: 18, width: 40, height: 14 },
    ]),
    { x: 10, y: 18, width: 65, height: 14 },
  );
});

test("boxBetween does not care which corner comes first", () => {
  const expected = { x: 10, y: 20, width: 30, height: 40 };
  assert.deepEqual(boxBetween({ x: 10, y: 20 }, { x: 40, y: 60 }), expected);
  assert.deepEqual(boxBetween({ x: 40, y: 60 }, { x: 10, y: 20 }), expected);
  assert.deepEqual(boxBetween({ x: 40, y: 20 }, { x: 10, y: 60 }), expected);
});

test("growBox adds the same margin on both sides", () => {
  assert.deepEqual(growBox({ x: 10, y: 20, width: 30, height: 10 }, 3, 1), {
    x: 7,
    y: 19,
    width: 36,
    height: 12,
  });
});

test("cropToPage keeps only the part on the page", () => {
  assert.deepEqual(cropToPage({ x: -20, y: 1390, width: 50, height: 50 }, page), {
    x: 0,
    y: 1390,
    width: 30,
    height: 10,
  });
  const offPage = cropToPage({ x: 1200, y: 10, width: 50, height: 50 }, page);
  assert.equal(offPage.width, 0);
});

test("slideOntoPage keeps the size and moves the box inside", () => {
  assert.deepEqual(slideOntoPage({ x: 980, y: -30, width: 100, height: 40 }, page), {
    x: 900,
    y: 0,
    width: 100,
    height: 40,
  });
  assert.deepEqual(slideOntoPage({ x: 5, y: 5, width: 3000, height: 40 }, page), {
    x: 0,
    y: 5,
    width: 1000,
    height: 40,
  });
});

test("containsPoint and boxesOverlap", () => {
  const box = { x: 10, y: 10, width: 20, height: 10 };
  assert.equal(containsPoint(box, { x: 15, y: 15 }), true);
  assert.equal(containsPoint(box, { x: 31, y: 15 }), false);
  assert.equal(boxesOverlap(box, { x: 25, y: 15, width: 20, height: 20 }), true);
  assert.equal(boxesOverlap(box, { x: 30, y: 10, width: 20, height: 10 }), false);
});

test("asFractions divides by the page and never leaves it", () => {
  assert.deepEqual(asFractions({ x: 250, y: 700, width: 500, height: 140 }, page), {
    x: 0.25,
    y: 0.5,
    width: 0.5,
    height: 0.1,
  });
  const cut = asFractions({ x: 900, y: 0, width: 400, height: 140 }, page);
  assert.equal(cut.x + cut.width, 1);
});

test("paintedPixels covers the whole box with whole pixels", () => {
  assert.deepEqual(paintedPixels({ x: 10.4, y: 20.6, width: 5.2, height: 3.1 }, page), {
    x: 10,
    y: 20,
    width: 6,
    height: 4,
  });
});

test("hasVisibleInk sees dark print and not an empty or faint area", () => {
  const area = { x: 10, y: 10, width: 30, height: 12 };
  assert.equal(hasVisibleInk(whitePageWithInk({ x: 15, y: 14, width: 4, height: 6 }), area), true);
  assert.equal(hasVisibleInk(whitePageWithInk(null), area), false);
  // White text on white paper, drawn one shade off.
  assert.equal(
    hasVisibleInk(whitePageWithInk({ x: 15, y: 14, width: 4, height: 6 }, 250), area),
    false,
  );
  // Ink outside the box does not count.
  assert.equal(hasVisibleInk(whitePageWithInk({ x: 45, y: 30, width: 5, height: 5 }), area), false);
  // A box that hangs off the image is cut to it.
  assert.equal(
    hasVisibleInk(whitePageWithInk({ x: 55, y: 35, width: 5, height: 5 }), {
      x: 50,
      y: 30,
      width: 100,
      height: 100,
    }),
    true,
  );
});

// A row of letters, each two pixels wide and shorter than the box, with ink where the text has no space.
function pageWithLetters(starts: number[]): Pixels {
  const pixels = whitePageWithInk(null);
  for (const start of starts) {
    for (let row = 12; row < 18; row++) {
      pixels.data.fill(20, (row * 60 + start) * 4, (row * 60 + start + 2) * 4);
    }
  }
  return pixels;
}

test("widenToGaps takes in the whole word an edge cuts", () => {
  // Two words: 10 to 18 and 24 to 35.
  const pixels = pageWithLetters([10, 13, 16, 24, 27, 30, 33]);
  assert.deepEqual(widenToGaps(pixels, { x: 28, y: 10, width: 3, height: 10 }, 30), {
    x: 24,
    y: 10,
    width: 11,
    height: 10,
  });
});

test("widenToGaps leaves an edge that is already beside or inside a gap", () => {
  const pixels = pageWithLetters([10, 13, 16, 24, 27, 30, 33]);
  const exact = { x: 24, y: 10, width: 11, height: 10 };
  assert.deepEqual(widenToGaps(pixels, exact, 30), exact);
  const insideTheGap = { x: 21, y: 10, width: 16, height: 10 };
  assert.deepEqual(widenToGaps(pixels, insideTheGap, 30), insideTheGap);
});

test("widenToGaps stops at its reach when a line runs across the page", () => {
  const pixels = whitePageWithInk({ x: 0, y: 14, width: 60, height: 2 });
  const box = { x: 25, y: 10, width: 10, height: 10 };
  assert.deepEqual(widenToGaps(pixels, box, 12), box);
});
