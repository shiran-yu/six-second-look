import assert from "node:assert/strict";
import { test } from "node:test";
import { demoPages } from "../../shared/demo/pages.ts";
import { tooFewAnswersWords } from "../../src/look/words.ts";
import { fittingSize, labelPlaces } from "../../src/results/labelPlaces.ts";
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
    "The results show here from 3 answers on.",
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
function misplaced(terms: { label: string; box: FractionalBox }[], ratio: number, size = 0.058): string[] {
  const labels = labelPlaces(terms, ratio, size);
  const height = 1.45 * size * ratio;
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
    assert.deepEqual(misplaced(targets, A4, 0.056), [], slug);
  }
  // Twelve terms at the foot of the page find room above.
  const crowd = Array.from({ length: 12 }, (_, index) => ({
    label: `Certified term number ${index}`,
    box: boxAt(0.6, 0.97),
  }));
  assert.deepEqual(misplaced(crowd, A4), []);
  assert.deepEqual(misplaced([{ label: "x".repeat(80), box: boxAt(0.5, 0) }], A4), []);
});

test("smaller letters make narrower labels, closer together", () => {
  const terms = [
    { label: "payroll", box: boxAt(0.1, 0.5) },
    { label: "Sage", box: boxAt(0.1, 0.5) },
  ];
  const [large, largeBelow] = labelPlaces(terms, A4);
  const [small, smallBelow] = labelPlaces(terms, A4, 0.029);
  assert.ok(large && largeBelow && small && smallBelow);
  assert.ok(Math.abs(small.width - large.width / 2) < 1e-9);
  assert.ok(Math.abs(smallBelow.y - small.y - (largeBelow.y - large.y) / 2) < 1e-9);
});

test("a label is never moved up past one that stands above it on the page", () => {
  const labels = labelPlaces(
    [
      { label: "balance sheet reconciliations", box: boxAt(0.3, 0.3) },
      { label: "month-end close", box: boxAt(0.1, 0.3) },
      { label: "Excel", box: boxAt(0.35, 0.31) },
    ],
    A4,
  );
  assert.deepEqual(
    labels.toSorted((first, second) => first.y - second.y).map((term) => term.label),
    ["month-end close", "balance sheet reconciliations", "Excel"],
  );
});

test("a crowd at the foot of the sheet is pushed up together, in the order of the page", () => {
  const crowd = Array.from({ length: 8 }, (_, index) => ({
    label: `Term ${index}`,
    box: boxAt(0.2, 0.9 + index * 0.01),
  }));
  const labels = labelPlaces([...crowd].reverse(), A4);
  assert.deepEqual(labels.map((term) => term.label), crowd.map((term) => term.label));
  for (const [index, label] of labels.slice(1).entries()) assert.ok(label.y > labels[index]!.y);
  assert.deepEqual(misplaced(crowd, A4), []);
  // One with a column to itself stays where it was.
  const apart = { label: "ACCA", box: boxAt(0.7, 0.9) };
  const alone = labelPlaces([apart], A4)[0];
  assert.equal(labelPlaces([...crowd, apart], A4).find((term) => term.label === "ACCA")?.y, alone?.y);
});

/** Labels that share a spot with another one, each with the note beside or above it. */
function covered(placed: ReturnType<typeof labelPlaces>, ratio: number, size: number): string[] {
  const taken = placed.map(({ label, x, y, width, noteSide }) => ({
    label,
    from: noteSide === "left" ? x - 0.22 : x,
    to: noteSide === "right" ? x + width + 0.22 : x + width,
    top: noteSide === "above" ? y - size * ratio : y,
    foot: y + 1.45 * size * ratio,
  }));
  return taken.flatMap((one, index) =>
    one.top < -1e-9 ||
    one.foot > 1 + 1e-9 ||
    taken
      .slice(index + 1)
      .some(
        (other) =>
          one.from < other.to && other.from < one.to && one.top < other.foot - 1e-9 && other.top < one.foot - 1e-9,
      )
      ? [one.label]
      : [],
  );
}

test("however many terms stuck, each keeps a line of its own, with its count", () => {
  for (const { slug, terms } of demoPages) {
    const all = terms.flatMap(({ label, box }) => (box === undefined ? [] : [{ label, box, note: "10 of 25" }]));
    assert.ok(all.length > 15);
    // Portrait, US Letter and landscape, on the screen and in the picture.
    for (const ratio of [A4, 8.5 / 11, 297 / 210]) {
      for (const most of [0.056, 0.06]) {
        const size = fittingSize(all, ratio, most);
        assert.deepEqual(covered(labelPlaces(all, ratio, size), ratio, size), [], `${slug} at ${ratio}`);
      }
    }
  }
  assert.equal(fittingSize([{ label: "Excel", note: "1 of 3" }], A4, 0.06), 0.06);
});

test("the count of a long term covers no word above it", () => {
  const terms = [
    { label: "month-end close", box: boxAt(0.1, 0.3), note: "1 of 3" },
    { label: "balance sheet reconciliations", box: boxAt(0.3, 0.3), note: "2 of 3" },
  ];
  const placed = labelPlaces(terms, A4, 0.06);
  assert.equal(placed[1]?.noteSide, "above");
  assert.deepEqual(covered(placed, A4, 0.06), []);
});

test("a term moves left when its count then fits beside it", () => {
  const terms = [{ label: "Immediate Life Support", box: boxAt(0.13, 0.3) }];
  const [counted] = labelPlaces(terms.map((term) => ({ ...term, note: "1 of 5" })), A4, 0.052);
  assert.equal(counted?.noteSide, "right");
  assert.ok(counted.x < 0.13);
  assert.equal(labelPlaces(terms, A4, 0.052)[0]?.x, 0.13);
});

test("the count beside a term covers no other term", () => {
  // Three terms on two lines, as on the resume of the browser walkthrough.
  const terms = [
    { label: "month-end close", box: boxAt(0.2, 0.24) },
    { label: "Excel", box: boxAt(0.37, 0.262) },
    { label: "Xero", box: boxAt(0.65, 0.262) },
    { label: "ACCA", box: boxAt(0.07, 0.48) },
  ];
  const placed = labelPlaces(terms.map((term) => ({ ...term, note: "1 of 3" })), A4, 0.056);
  assert.deepEqual(covered(placed, A4, 0.056), []);
  // Without counts they stay closer to their places.
  assert.ok(labelPlaces(terms, A4, 0.056).every(({ y }, index) => y <= (placed[index]?.y ?? 0)));
});

test("a term too long for the sheet gets smaller letters, and the others keep theirs", () => {
  const terms = ["Business Development Representative", "Excel"].map((label, index) => ({
    label,
    box: boxAt(0.1, 0.2 + index * 0.3),
  }));
  const [long, short] = labelPlaces(terms, A4, 0.056);
  assert.ok(long !== undefined && short !== undefined);
  assert.ok(long.size < 0.056 && long.x + long.width <= 1);
  assert.equal(short.size, 0.056);
});
