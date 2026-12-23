import assert from "node:assert/strict";
import { test } from "node:test";
import { isSameJob, pairTerms } from "../../shared/compare.ts";
import { comparisonGroups, nothingToCompare } from "../../src/results/words.ts";
import type { TalliedTerm, VersionCounts } from "../../src/results/words.ts";

const target = (label: string, remembered: number): TalliedTerm => ({ label, kind: "target", remembered });
const decoy = (label: string, remembered: number): TalliedTerm => ({ label, kind: "decoy", remembered });

/** `rightJob` of the people named the right job, and as many would call. */
function people(count: number, rightJob: number, answered = count): VersionCounts {
  return { answered, realCount: count, roleCorrectCount: rightJob, callYesCount: rightJob };
}

test("pairTerms pairs a term however the two pages write it", () => {
  const before = [target("Month-end close", 1), target("Registered Nurse", 2), target("Xero", 3), decoy("SAP", 1)];
  const now = [target("month end close", 3), target("RN", 0), decoy("SAP", 0), target("Epic", 2)];
  assert.deepEqual(pairTerms(before, now), [
    { before: before[0], now: now[0] },
    { before: before[1], now: now[1] },
    { before: before[3], now: now[2] },
    { before: null, now: now[3] },
    { before: before[2], now: null },
  ]);
});

test("a term that was absent and is on the page now is one pair, and extras are left out", () => {
  const extra: TalliedTerm = { label: "Sage", kind: "extra", remembered: 1 };
  assert.deepEqual(pairTerms([decoy("NetSuite", 1), extra], [target("NetSuite", 3), extra]), [
    { before: decoy("NetSuite", 1), now: target("NetSuite", 3) },
  ]);
});

test("isSameJob knows two names of one job from two jobs", () => {
  assert.ok(isSameJob("Registered Nurse", "RN"));
  assert.ok(isSameJob("Management Accountant", "management accountant"));
  assert.ok(!isSameJob("Management Accountant", "Payroll Manager"));
});

// The count stays on one line. What follows it may go on the next.
const counted = (count: number, all: number) => `${count}\u00a0of\u00a0${all}`;

test("the comparison gives counts side by side, the biggest gain first", () => {
  const terms = pairTerms(
    [target("Excel", 3), target("ACCA", 1), target("Xero", 2), target("Sage", 3), decoy("SAP", 1), decoy("Oracle", 3), decoy("NetSuite", 2)],
    [target("Excel", 3), target("ACCA", 3), target("NetSuite", 4), decoy("SAP", 2), decoy("Oracle", 0), decoy("Sage", 1)],
  );
  assert.deepEqual(comparisonGroups(people(4, 1), people(5, 3), terms), [
    {
      heading: "The whole page",
      rows: [
        { label: "People who answered", before: "4", now: "5" },
        { label: "Picked the right job", before: counted(1, 4), now: counted(3, 5) },
        { label: "Would call", before: counted(1, 4), now: counted(3, 5) },
      ],
    },
    {
      heading: "Added since the version before",
      rows: [{ label: "NetSuite", before: `${counted(2, 4)} picked it`, now: counted(4, 5) }],
    },
    {
      heading: "Remembered, on both pages",
      rows: [
        { label: "ACCA", before: counted(1, 4), now: counted(3, 5) },
        { label: "Excel", before: counted(3, 4), now: counted(3, 5) },
      ],
    },
    {
      heading: "Taken off since the version before",
      rows: [{ label: "Sage", before: counted(3, 4), now: `${counted(1, 5)} picked it` }],
    },
    {
      heading: "Picked, though on neither page. Fewer is better",
      rows: [
        { label: "Oracle", before: counted(3, 4), now: counted(0, 5) },
        { label: "SAP", before: counted(1, 4), now: counted(2, 5) },
      ],
    },
    {
      heading: "Tested in one version only",
      rows: [{ label: "Xero", before: counted(2, 4), now: "not tested" }],
    },
  ]);
});

test("everyone who answered is counted, also when only the newest answers are compared", () => {
  const [page] = comparisonGroups(people(100, 40, 130), people(6, 3), []);
  assert.deepEqual(page?.rows.slice(0, 2), [
    { label: "People who answered", before: "130, newest 100 counted", now: "6" },
    { label: "Picked the right job", before: `${counted(40, 100)} (40%)`, now: `${counted(3, 6)} (50%)` },
  ]);
});

test("percentages appear only when both versions have five answers", () => {
  const terms = pairTerms([target("Excel", 2)], [target("Excel", 4)]);
  const excel = (before: number, now: number) =>
    comparisonGroups(people(before, 0), people(now, 0), terms)[1]?.rows[0];
  assert.deepEqual(excel(5, 6), { label: "Excel", before: `${counted(2, 5)} (40%)`, now: `${counted(4, 6)} (67%)` });
  assert.deepEqual(excel(4, 6), { label: "Excel", before: counted(2, 4), now: counted(4, 6) });
  assert.deepEqual(excel(6, 4), { label: "Excel", before: counted(2, 6), now: counted(4, 4) });
});

test("without answers on both sides the comparison says what it waits for", () => {
  assert.match(nothingToCompare(people(1, 0), people(0, 0)) ?? "", /^1 person answered the version before\./);
  assert.match(nothingToCompare(people(0, 0), people(2, 0)) ?? "", /^Nobody answered the version before/);
  assert.equal(nothingToCompare(people(1, 0), people(1, 0)), null);
});
