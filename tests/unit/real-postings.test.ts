// How much of a real job posting the reader finds, on 32 public postings that were kept aside while
// its rules were written. Two AI readers marked what each asks for, and no person did. `before` and
// `found` are what the reader gave before the rules of 2026-12-22 and on their first run. The text
// belongs to the employers, so only the links are here.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { namedTerms } from "../../shared/terms.ts";

type Posting = { title: string; url: string; marked: [string[], string[]]; before: string[]; found: string[] };

const file = new URL("../data/real-postings.json", import.meta.url);
const postings = JSON.parse(readFileSync(file, "utf8")) as Posting[];

// "driver's licence" and "Driver's License" are one term.
const isSame = (one: string, other: string): boolean =>
  one.toLowerCase() === other.toLowerCase() || namedTerms([one], other).length > 0 || namedTerms([other], one).length > 0;
const isIn = (term: string, terms: readonly string[]): boolean => terms.some((other) => isSame(term, other));
const percent = (part: number, whole: number): number => Math.round((100 * part) / whole);

function measure(version: "before" | "found"): { ofBothMarks: number; markedByOne: number } {
  let [marks, hits, terms, backed] = [0, 0, 0, 0];
  for (const { marked: [one, other], [version]: found } of postings) {
    const both = one.filter((term) => isIn(term, other));
    marks += both.length;
    hits += both.filter((term) => isIn(term, found)).length;
    terms += found.length;
    backed += found.filter((term) => isIn(term, [...one, ...other])).length;
  }
  return { ofBothMarks: percent(hits, marks), markedByOne: percent(backed, terms) };
}

test("the posting reader found 52% of what both readers marked, and 39% before", () => {
  assert.equal(postings.length, 32);
  assert.deepEqual(measure("before"), { ofBothMarks: 39, markedByOne: 69 });
  assert.deepEqual(measure("found"), { ofBothMarks: 52, markedByOne: 73 });
});
