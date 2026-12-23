import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { changedExample } from "../../src/results/changedExample.ts";
import { comparisonGroups, stuckTerms } from "../../src/results/words.ts";

const { before, terms } = changedExample.comparison;
const now = { ...changedExample.now.summary, answered: changedExample.now.realCount };

test("no made-up count is larger than the made-up number of people", () => {
  for (const pair of terms) {
    for (const side of [pair.before, pair.now]) assert.ok((side?.remembered ?? 0) <= changedExample.now.realCount);
  }
  assert.ok(before.roleCorrectCount <= before.realCount && now.roleCorrectCount <= now.realCount);
});

test("the example has both sheets, and says which terms were added", () => {
  assert.ok(stuckTerms(terms.flatMap((pair) => pair.before ?? [])) !== null);
  assert.ok(stuckTerms(terms.flatMap((pair) => pair.now ?? [])) !== null);
  const rows = comparisonGroups(before, now, terms).flatMap((group) => group.rows);
  const powerBi = rows.find((row) => row.label === "Power BI");
  assert.deepEqual([powerBi?.before, powerBi?.now], ["1\u00a0of\u00a04 picked it", "3\u00a0of\u00a04"]);
});

test("the pictures of the example exist", () => {
  for (const path of Object.values(changedExample.images)) {
    assert.ok(readFileSync(new URL(`../../public${path}`, import.meta.url)).length > 10_000, path);
  }
});
