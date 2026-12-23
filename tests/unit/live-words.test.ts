import assert from "node:assert/strict";
import { test } from "node:test";
import { wordsSoFar } from "../../src/look/liveWords.ts";

const turn = (order: number, transcript: string) => ({ type: "Turn", turn_order: order, transcript });

test("a turn replaces its earlier version, and turns follow each other in order", () => {
  const turns = new Map<number, string>();
  assert.equal(wordsSoFar(turns, turn(0, "She does the monk")), "She does the monk");
  assert.equal(wordsSoFar(turns, turn(0, "She does the month-end close.")), "She does the month-end close.");
  assert.equal(wordsSoFar(turns, turn(1, " Payroll ")), "She does the month-end close. Payroll");
  assert.equal(wordsSoFar(turns, turn(2, "")), "She does the month-end close. Payroll");
});

test("other messages change nothing", () => {
  const turns = new Map([[0, "Xero"]]);
  for (const message of [{ type: "Begin", id: "1" }, { type: "Termination" }, null, "Turn", {}]) {
    assert.equal(wordsSoFar(turns, message), "Xero");
  }
});
