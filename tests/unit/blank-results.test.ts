import assert from "node:assert/strict";
import { test } from "node:test";
import { demoPages } from "../../shared/demo/pages.ts";
import { tooFewAnswersWords } from "../../src/look/words.ts";
import { labelPlaces } from "../../src/results/labelPlaces.ts";
import { sheetsWords, stuckTerms } from "../../src/results/words.ts";
import type { FractionalBox } from "../../src/ui/index.ts";

const A4 = 210 / 297;
const boxAt = (x: number, y: number): FractionalBox => ({ x, y, width: 0.1, height: 0.015 });

test("only what somebody remembered is left on the blank page", () => {
  const python = { kind: "target" as const, remembered: 2, box: boxAt(0.1, 0.1) };
  const forgotten = { kind: "target" as const, remembered: 0, box: boxAt(0.1, 0.2) };
  const named = { kind: "extra" as const, remembered: 1, box: boxAt(0.1, 0.3) };
  const picked = { kind: "decoy" as const, remembered: 2, box: null };
  assert.deepEqual(stuckTerms([python, forgotten, named, picked]), [python, named]);
  assert.deepEqual(stuckTerms([forgotten, picked]), []);
});

test("the page is not blanked when a remembered term has no place on it", () => {
  const unplaced = { kind: "target" as const, box: null };
  assert.equal(stuckTerms([{ ...unplaced, remembered: 1 }]), null);
  // A forgotten one is not missed on the blank page.
  assert.deepEqual(stuckTerms([{ ...unplaced, remembered: 0 }]), []);
});

test("the reveal of an example shows the results from three real answers on", () => {
  assert.equal(
    tooFewAnswersWords(0, false),
    "Nobody has answered this page yet. The results show here from 3 answers on.",
  );
  assert.equal(
    tooFewAnswersWords(1, true),
    "This page has 1 answer so far, and it is yours. The results show here from 3 answers on.",
  );
  assert.equal(
    tooFewAnswersWords(2, true),
    "This page has 2 answers so far, yours included. The results show here from 3 answers on.",
  );
  // The test robot's answer is not counted.
  assert.match(tooFewAnswersWords(2, false) ?? "", /^This page has 2 answers so far\./);
  assert.equal(tooFewAnswersWords(3, true), null);
});

test("the two sheets are described with their number of terms", () => {
  assert.equal(
    sheetsWords(0, 3),
    "Two sheets, blank except for the tested terms that someone remembered: none on the version before, 3 on this one. The tables below give each count.",
  );
});

test("a label starts at its box, and moves left only when it would leave the sheet", () => {
  const [left, right] = labelPlaces(
    [
      { label: "Excel", box: boxAt(0.3, 0.2) },
      { label: "Assistant Manager", box: boxAt(0.85, 0.6) },
    ],
    A4,
  );
  assert.equal(left?.x, 0.3);
  assert.ok(right !== undefined && right.x < 0.85 && right.x + right.width <= 1);
});

test("two labels on one line go on lines of their own, the first where it was", () => {
  const [first, second] = labelPlaces(
    [
      { label: "cannulation", box: boxAt(0.2, 0.48) },
      { label: "IV therapy", box: boxAt(0.09, 0.48) },
    ],
    A4,
  );
  assert.equal(first?.label, "IV therapy");
  assert.ok(first !== undefined && Math.abs(first.y - 0.48) < 0.03);
  assert.ok(second !== undefined && second.y > first.y);
});

/** Overlapping labels, or labels that leave the sheet. */
function misplaced(terms: { label: string; box: FractionalBox }[], ratio: number): string[] {
  const labels = labelPlaces(terms, ratio);
  const height = 1.45 * 0.058 * ratio;
  return labels.flatMap((one, index) => {
    const isOff = one.x < 0 || one.x + one.width > 1 || one.y < 0 || one.y + height > 1 + 1e-9;
    const overlaps = labels
      .slice(index + 1)
      .some(
        (other) =>
          one.x < other.x + other.width &&
          other.x < one.x + one.width &&
          Math.abs(one.y - other.y) < height - 1e-9,
      );
    return isOff || overlaps ? [one.label] : [];
  });
}

test("no label covers another or leaves the sheet, on the examples and in a crowded corner", () => {
  for (const { slug, terms } of demoPages) {
    const targets = terms.flatMap(({ label, kind, box }) =>
      kind === "target" && box !== undefined ? [{ label, box }] : [],
    );
    assert.ok(targets.length > 0);
    assert.deepEqual(misplaced(targets, A4), [], slug);
  }
  // Twelve terms at the foot of the page find room above.
  const crowd = Array.from({ length: 12 }, (_, index) => ({
    label: `Certified term number ${index}`,
    box: boxAt(0.6, 0.97),
  }));
  assert.deepEqual(misplaced(crowd, A4), []);
  assert.deepEqual(misplaced([{ label: "x".repeat(80), box: boxAt(0.5, 0) }], A4), []);
});
