import assert from "node:assert/strict";
import { test } from "node:test";
import { summarise } from "../../shared/score.ts";
import { verdictFor } from "../../shared/verdict.ts";
import type { VerdictTerm } from "../../shared/verdict.ts";

const answers = [1, 2, 3].map(() => ({ isSample: false, roleCorrect: true, call: "yes" as const, score: 0.5 }));

function target(label: string, remembered: number, notReached: number): VerdictTerm {
  const counts = { shown: 3, recalled: 0, partly: 0, sampleShown: 0, sampleTapped: 0 };
  return { label, kind: "target", remembered, notReached, ...counts };
}

function verdict(terms: VerdictTerm[]): string {
  return verdictFor({ summary: summarise(answers), terms })!;
}

test("a term nobody forgot is not called missed when some never had it on screen", () => {
  const spoken = verdict([target("Excel", 3, 0), target("Payroll", 0, 3), target("Xero", 1, 2), target("Sage", 0, 1)]);
  assert.match(spoken, /Excel/);
  assert.match(spoken, /Sage/);
  assert.doesNotMatch(spoken, /Payroll/);
});

test("a term that people had on screen and forgot is called missed", () => {
  assert.match(verdict([target("Excel", 3, 0), target("Payroll", 0, 0)]), /Payroll/);
});

test("nothing is called missed when every other term was out of sight", () => {
  const spoken = verdict([target("Excel", 3, 0), target("Payroll", 0, 3)]);
  assert.doesNotMatch(spoken, /Payroll/);
  assert.equal(spoken, verdict([target("Excel", 3, 0)]));
});

test("there is no verdict before three people have answered", () => {
  assert.equal(verdictFor({ summary: summarise(answers.slice(1)), terms: [target("Excel", 2, 0)] }), null);
});

test("a term that someone named a part of is not called missed, and neither is one noticed more", () => {
  const partly = (label: string, count: number) => ({ ...target(label, 0, 0), partly: count });
  const spoken = verdict([target("Excel", 3, 0), partly("Month-end close", 1), target("Sage", 2, 0), target("Xero", 0, 0)]);
  assert.match(spoken, /Least noticed was Xero\./);
  const others = verdict([target("Excel", 3, 0), target("Sage", 3, 0), partly("Month-end close", 1), target("Xero", 2, 0)]);
  assert.doesNotMatch(others, /Least noticed/);
});
