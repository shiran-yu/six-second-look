import assert from "node:assert/strict";
import { test } from "node:test";
import {
  FOLD_HIDE_AT,
  FOLD_MIN_ANSWERS,
  REACHED_END_AT,
  jobZoneSummary,
  medianFold,
  termsBelowFold,
} from "../../shared/fold.ts";
import { foldSentence } from "../../src/results/words.ts";

test("medianFold returns null for empty or all-NaN stretches", () => {
  assert.equal(medianFold([]), null);
  assert.equal(medianFold([{ top: 0, bottom: Number.NaN }]), null);
});

test("medianFold computes exact odd and even medians, clamps to [0, 1], and counts reached-end", () => {
  assert.deepEqual(
    medianFold([
      { top: 0, bottom: 0.9 },
      { top: 0, bottom: 0.5 },
      { top: 0, bottom: 0.7 },
    ]),
    { medianBottom: 0.7, reachedEndCount: 0, measuredCount: 3 },
  );

  assert.deepEqual(
    medianFold([
      { top: 0, bottom: 1.2 },
      { top: 0, bottom: -0.2 },
      { top: 0, bottom: 0.4 },
      { top: 0, bottom: 0.8 },
    ]),
    { medianBottom: 0.6000000000000001, reachedEndCount: 1, measuredCount: 4 },
  );

  assert.deepEqual(
    medianFold([
      { top: 0, bottom: REACHED_END_AT },
      { top: 0, bottom: 0.979 },
      { top: 0, bottom: 1 },
      { top: 0, bottom: Number.NaN },
    ]),
    { medianBottom: REACHED_END_AT, reachedEndCount: 2, measuredCount: 3 },
  );
});

test("jobZoneSummary counts placed asked terms by vertical third and ignores unasked or unplaced terms", () => {
  const summary = jobZoneSummary([
    { label: "Python", asked: true, box: { y: 0.1, height: 0.04 } }, // center 0.12 -> top
    { label: "Excel", asked: true, box: { y: 0.3, height: 0.06 } }, // center 0.33 -> top (< 1/3)
    { label: "SQL", asked: true, box: { y: 0.34, height: 0.04 } }, // center 0.36 -> middle
    { label: "Audit", asked: true, box: { y: 0.64, height: 0.04 } }, // center 0.66 -> middle (< 2/3)
    { label: "ACCA", asked: true, box: { y: 0.66, height: 0.02 } }, // center 0.67 -> bottom (>= 2/3)
    { label: "Power BI", asked: true, box: { y: 0.85, height: 0.04 } }, // center 0.87 -> bottom
    { label: "Unasked", asked: false, box: { y: 0.1, height: 0.04 } },
    { label: "Unplaced", asked: true, box: null },
    { label: "MissingBox", asked: true },
  ]);

  assert.deepEqual(summary, {
    topThird: 2,
    middleThird: 2,
    bottomThird: 2,
    total: 6,
  });
});

test("termsBelowFold returns only placed asked terms whose vertical center sits below the clamped fold", () => {
  const terms = [
    { label: "Above", asked: true, box: { y: 0.4, height: 0.1 } }, // center 0.45
    { label: "OnLine", asked: true, box: { y: 0.5, height: 0.2 } }, // center 0.60 (not strictly > 0.60)
    { label: "Below", asked: true, box: { y: 0.6, height: 0.04 } }, // center 0.62
    { label: "Bottom", asked: true, box: { y: 0.85, height: 0.04 } }, // center 0.87
    { label: "UnaskedBelow", asked: false, box: { y: 0.9, height: 0.04 } },
    { label: "Unplaced", asked: true, box: null },
  ];

  assert.deepEqual(
    termsBelowFold(terms, 0.6).map((term) => term.label),
    ["Below", "Bottom"],
  );
  assert.deepEqual(termsBelowFold(terms, 1.5), []);
  assert.deepEqual(
    termsBelowFold(terms, -0.5).map((term) => term.label),
    ["Above", "OnLine", "Below", "Bottom"],
  );
});

test("foldSentence stays quiet below the minimum answers or at/above the hide threshold, and names below-fold terms", () => {
  const terms = [
    { label: "Python", asked: true, box: { y: 0.2, height: 0.02 } },
    { label: "Terraform", asked: true, box: { y: 0.7, height: 0.02 } },
    { label: "PostgreSQL", asked: true, box: { y: 0.8, height: 0.02 } },
    { label: "ACCA", asked: true, box: { y: 0.9, height: 0.02 } },
  ];

  assert.equal(foldSentence(null, terms, "user"), null);
  assert.equal(
    foldSentence({ medianBottom: 0.6, reachedEndCount: 0, measuredCount: FOLD_MIN_ANSWERS - 1 }, terms, "user"),
    null,
  );
  assert.equal(
    foldSentence({ medianBottom: FOLD_HIDE_AT, reachedEndCount: 2, measuredCount: 4 }, terms, "user"),
    null,
  );
  assert.equal(
    foldSentence({ medianBottom: 0.6, reachedEndCount: 0, measuredCount: 3 }, [terms[0]!], "user"),
    "Half stopped at 60% down the page (3 people). No job-asked terms sit below that line.",
  );
  assert.equal(
    foldSentence({ medianBottom: 0.6, reachedEndCount: 0, measuredCount: 3 }, [terms[0]!, terms[1]!], "demo"),
    "Half stopped at 60% down the page (3 answers). 1 job-asked term sits below that line: Terraform.",
  );
  assert.equal(
    foldSentence({ medianBottom: 0.6, reachedEndCount: 0, measuredCount: 4 }, terms, "user"),
    "Half stopped at 60% down the page (4 people). 3 job-asked terms sit below that line: Terraform, PostgreSQL and 1 more.",
  );
});
