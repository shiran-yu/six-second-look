import assert from "node:assert/strict";
import { test } from "node:test";
import { verdictFor } from "../../shared/verdict.ts";
import {
  answerers,
  callSentence,
  headline,
  lookingNowSentence,
  memoryReadout,
  namedExtras,
  rankedDecoys,
  rankedTargets,
  scoreSentence,
  termNote,
  termReadout,
  termRecallTone,
  wrongPicksWords,
} from "../../src/results/words.ts";
import type { TermCounts, Totals } from "../../src/results/words.ts";

function target(label: string, shown: number, remembered: number, recalled = 0): TermCounts {
  return {
    label,
    kind: "target",
    asked: false,
    shown,
    tapped: remembered - recalled,
    recalled,
    remembered,
    partly: 0,
    notReached: 0,
    sampleShown: 0,
    sampleTapped: 0,
  };
}

function decoy(label: string, shown: number, tapped: number): TermCounts {
  return {
    label,
    kind: "decoy",
    asked: true,
    shown,
    tapped,
    recalled: 0,
    remembered: tapped,
    partly: 0,
    notReached: 0,
    sampleShown: 0,
    sampleTapped: 0,
  };
}

function totals(
  realCount: number,
  roleCorrect: number,
  callYes: number,
  score: number,
  terms: TermCounts[],
  callMaybe = 0,
): Totals {
  const isEmpty = realCount === 0;
  return {
    kind: "user",
    summary: {
      realCount,
      roleCorrectCount: roleCorrect,
      callYesCount: callYes,
      callMaybeCount: callMaybe,
      score: isEmpty ? null : score,
    },
    terms,
  };
}

test("people who tapped a term and others who named it are added up", () => {
  const term = { ...target("Python", 5, 4), tapped: 2, recalled: 2 };
  assert.equal(termReadout(term), "Python: remembered by 4 of 5. 2 named it before seeing the list.");
});

test("a demo counts answers, a user page counts people", () => {
  assert.equal(answerers(1, "demo"), "1 answer");
  assert.equal(answerers(3, "demo"), "3 answers");
  assert.equal(answerers(1, "user"), "1 person");
  assert.equal(answerers(3, "user"), "3 people");
});

test("no sentence on a demo speaks of people", () => {
  const terms = [target("Python", 4, 3), target("SQL", 4, 1)];
  const forgotten = [target("Python", 4, 3), target("SQL", 4, 0)];
  const demo = (real: number, role: number, call: number, of: TermCounts[]): Totals => ({
    ...totals(real, role, call, 0.4, of),
    kind: "demo",
  });
  assert.equal(
    headline(demo(4, 1, 0, terms)),
    "1 of 4 answers picks the right job. Python was remembered most, in 3 of 4.",
  );
  assert.equal(
    headline(demo(4, 4, 0, forgotten)),
    "All 4 answers pick the right job. No answer includes SQL.",
  );
  assert.equal(
    headline(demo(1, 0, 0, [target("Python", 1, 1), target("SQL", 1, 0)])),
    "The only answer so far picks the wrong job. It does not include SQL.",
  );
  assert.equal(callSentence(demo(4, 1, 0, terms)), "No answer says yes to a call.");
  assert.equal(callSentence(demo(4, 1, 1, terms)), "1 of 4 says yes to a call.");
  assert.equal(callSentence(demo(2, 1, 2, terms)), "Both answers say yes to a call.");
  for (let real = 1; real <= 4; real++) {
    for (let yes = 0; yes <= real; yes++) {
      const words = `${headline(demo(real, yes, yes, terms))} ${callSentence(demo(real, yes, yes, terms))}`;
      assert.doesNotMatch(words, /people|person|nobody|everyone|they/i);
    }
  }
});

test("targets are ranked by the share who remembered, decoys are left out", () => {
  const ranked = rankedTargets([
    target("SQL", 6, 1),
    decoy("Kubernetes", 6, 6),
    target("Python", 6, 5),
    target("BSc Physics", 6, 0),
  ]);
  assert.deepEqual(
    ranked.map((term) => term.label),
    ["Python", "SQL", "BSc Physics"],
  );
});

test("a term seen by fewer people is ranked by share, not by count", () => {
  const ranked = rankedTargets([target("SQL", 10, 4), target("Python", 2, 2)]);
  assert.deepEqual(
    ranked.map((term) => term.label),
    ["Python", "SQL"],
  );
});

test("a decoy named from memory counts like one that was tapped", () => {
  const named = { ...decoy("Go", 4, 0), recalled: 2, remembered: 2 };
  assert.deepEqual(
    rankedDecoys([decoy("Rust", 4, 1), named]).map((term) => term.label),
    ["Go", "Rust"],
  );
});

test("untested terms appear only when somebody named them, and never in the headline", () => {
  const extra = (label: string, recalled: number): TermCounts => ({
    ...target(label, 4, recalled, recalled),
    kind: "extra",
  });
  const terms = [extra("Sage", 0), extra("Excel", 1), extra("Xero", 4), target("SQL", 4, 2)];
  assert.deepEqual(
    namedExtras(terms).map((term) => term.label),
    ["Xero", "Excel"],
  );
  assert.deepEqual(
    rankedTargets(terms).map((term) => term.label),
    ["SQL"],
  );
  assert.equal(headline(totals(4, 2, 0, 0.5, terms)), "2 of 4 people picked the right job.");
  assert.equal(
    termReadout(extra("Xero", 1)),
    "Xero: named without help by 1 of 4. Not part of the score.",
  );
});

test("people who never scrolled to a term are counted beside it", () => {
  const term = { ...target("ACCA", 5, 1), asked: true, notReached: 2 };
  assert.equal(
    termReadout(term),
    "ACCA: remembered by 1 of 5. 2 of 5 never scrolled this far.",
  );
  assert.equal(termNote(term), "2 of 5 never scrolled this far");
  assert.equal(termNote(target("SQL", 5, 1)), undefined);
});

test("the closed list of absent terms gives its picks in the line that opens it", () => {
  const absent = (remembered: number): TermCounts => ({ ...target("Sage", 4, remembered), kind: "decoy" });
  const five = [absent(0), absent(0), absent(0), absent(0), absent(0)];
  const said = "5 terms on the list were never on the page";
  assert.equal(wrongPicksWords(five, 0, "user"), said);
  assert.equal(wrongPicksWords(five, 4, "user"), `${said}: no wrong picks from 4 people`);
  assert.equal(wrongPicksWords([absent(1), ...five.slice(1)], 1, "user"), `${said}: 1 wrong pick from 1 person`);
  assert.equal(wrongPicksWords([absent(1), absent(2)], 4, "demo"), "2 terms on the list were never on the page: 3 wrong picks from 4 answers");
});

test("an untested term says that the posting asks for it, and not twice who named it", () => {
  const extra: TermCounts = { ...target("Xero", 4, 2, 2), kind: "extra" };
  assert.equal(termNote({ ...extra, asked: true }), "the posting asks for this");
  assert.equal(termNote(extra), undefined);
});

test("the headline does not say a term was forgotten when nobody had it on screen", () => {
  const unseen = (label: string): TermCounts => ({ ...target(label, 3, 0), notReached: 3 });
  const headlineOf = (...terms: TermCounts[]) =>
    headline(totals(3, 3, 0, 0.5, terms)).replace("All 3 people picked the right job. ", "");
  const [python, sql] = [target("Python", 3, 2), target("SQL", 3, 0)];

  assert.equal(
    headlineOf(python, sql, unseen("AAT")),
    "Nobody named or picked SQL. AAT was never on screen.",
  );
  assert.equal(
    headlineOf(python, unseen("AAT"), unseen("Sage")),
    "AAT and Sage were never on screen.",
  );
  assert.equal(
    headlineOf(python, target("Excel", 3, 1), unseen("AAT"), unseen("Sage"), unseen("Xero")),
    "Python was remembered most, by 2 of 3. AAT, Sage and 1 other term were never on screen.",
  );
  // Not "any of the terms" and not "every term", because one was out of reach.
  assert.equal(headlineOf(sql, unseen("AAT")), "Nobody named or picked SQL. AAT was never on screen.");
  assert.equal(headlineOf(target("Python", 3, 3), unseen("AAT")), "AAT was never on screen.");
  // One person had it on screen and missed it.
  assert.equal(headlineOf(python, { ...sql, notReached: 2 }), "Nobody named or picked SQL.");
});

test("decoys are ranked by taps", () => {
  const ranked = rankedDecoys([decoy("Go", 4, 1), target("Python", 4, 4), decoy("Rust", 4, 3)]);
  assert.deepEqual(
    ranked.map((term) => term.label),
    ["Rust", "Go"],
  );
});

test("the headline with no answers", () => {
  assert.equal(headline(totals(0, 0, 0, 0, [target("Python", 0, 0)])), "Nobody has answered yet.");
});

test("the headline names the count and one forgotten term", () => {
  const terms = [target("Python", 6, 5), target("BSc Physics", 6, 0)];
  assert.equal(
    headline(totals(6, 4, 2, 0.4, terms)),
    "4 of 6 people picked the right job. Nobody named or picked BSc Physics.",
  );
});

test("the headline names forgotten terms the posting asks for first", () => {
  const asked = { ...target("Tableau", 5, 0), asked: true };
  const terms = [target("Excel", 5, 0), target("SQL", 5, 0), asked, target("Python", 5, 5)];
  assert.equal(
    headline(totals(5, 5, 0, 0.2, terms)),
    "All 5 people picked the right job. Nobody named or picked Tableau, Excel or 1 other term.",
  );
});

test("the headline for one answer does not say nobody", () => {
  const terms = [target("Python", 1, 1), target("SQL", 1, 0)];
  assert.equal(
    headline(totals(1, 0, 0, 0.5, terms)),
    "1 person has looked, and picked the wrong job. They did not name or pick SQL.",
  );
});

test("the headline names the best term when none was forgotten", () => {
  const terms = [target("SQL", 4, 1), target("Python", 4, 3)];
  assert.equal(
    headline(totals(4, 0, 0, 0.5, terms)),
    "None of the 4 people picked the right job. Python was remembered most, by 3 of 4.",
  );
});

test("the headline when every term was remembered by everyone, and by no one", () => {
  assert.equal(
    headline(totals(3, 3, 3, 1, [target("SQL", 3, 3), target("Python", 3, 3, 3)])),
    "All 3 people picked the right job. Everyone remembered every term.",
  );
  assert.equal(
    headline(totals(3, 1, 0, 0, [target("SQL", 3, 0), target("Python", 3, 0)])),
    "1 of 3 people picked the right job. Nobody named or picked any of the terms.",
  );
});

test("the headline says nothing about terms when they all tie", () => {
  const terms = [target("SQL", 4, 2), target("Python", 4, 2)];
  assert.equal(headline(totals(4, 2, 0, 0.5, terms)), "2 of 4 people picked the right job.");
});

test("no sentence in the view carries a percentage below five answers", () => {
  const few = totals(4, 3, 1, 0.42, [target("Python", 4, 3), target("SQL", 4, 0)]);
  assert.equal(scoreSentence(few), null);
  for (const sentence of [headline(few), callSentence(few)]) {
    assert.doesNotMatch(String(sentence), /percent|%/);
  }
});

test("the score sentence from five answers on", () => {
  assert.equal(
    scoreSentence(totals(5, 3, 1, 0.424, [])),
    "With wrong picks taken off, the score is 42 out of 100.",
  );
  assert.equal(scoreSentence(totals(5, 3, 1, -0.1, [])), "The answers were no better than tapping at random.");
});

test("the call sentence", () => {
  assert.equal(callSentence(totals(0, 0, 0, 0, [])), null);
  assert.equal(callSentence(totals(1, 1, 1, 0, [])), "They would call.");
  assert.equal(callSentence(totals(6, 1, 0, 0, [])), "Nobody said yes to a call.");
  assert.equal(callSentence(totals(6, 1, 2, 0, [])), "2 of 6 would call.");
  assert.equal(callSentence(totals(1, 1, 0, 0, [])), "They said no to a call.");
  assert.equal(callSentence(totals(1, 1, 0, 0, [], 1)), "They said maybe to a call.");
  assert.equal(callSentence(totals(6, 1, 0, 0, [], 2)), "Nobody said yes to a call, and 2 said maybe.");
  assert.equal(callSentence(totals(6, 1, 2, 0, [], 1)), "2 of 6 would call, and 1 said maybe.");
  const demo = { ...totals(3, 1, 1, 0, [], 1), kind: "demo" as const };
  assert.equal(callSentence(demo), "1 of 3 says yes to a call, and 1 says maybe.");
  assert.equal(callSentence(totals(6, 1, 6, 0, [])), "All 6 people would call.");
  assert.equal(callSentence(totals(2, 1, 2, 0, [])), "Both people would call.");
});

test("looking now is singular for one", () => {
  assert.equal(lookingNowSentence(1), "1 person is looking right now.");
  assert.equal(lookingNowSentence(2), "2 people are looking right now.");
});

test("the readout of one term", () => {
  assert.equal(termReadout(target("Python", 0, 0)), "Python: no answers yet.");
  assert.equal(termReadout(target("Python", 5, 3)), "Python: remembered by 3 of 5.");
  assert.equal(
    termReadout(target("Python", 5, 3, 1)),
    "Python: remembered by 3 of 5. 1 named it before seeing the list.",
  );
});

test("the verdict waits for three answers", () => {
  assert.equal(verdictFor(totals(2, 2, 2, 0.5, [target("Python", 2, 2)])), null);
});

test("the verdict names the best and the least remembered terms, never the same one", () => {
  const terms = [
    target("SQL", 6, 1),
    target("Python", 6, 5),
    target("Tableau", 6, 4),
    target("BSc Physics", 6, 0),
  ];
  const script = verdictFor(totals(6, 4, 2, 0.4, terms));
  assert.equal(
    script,
    "6 people saw your page for six seconds each. 4 people picked the right job. " +
      "2 people would call you. They remembered Python and Tableau best. " +
      "Least noticed were BSc Physics and SQL. With wrong picks taken off, the score is 40 out of 100.",
  );
});

test("the verdict names no least remembered term when every term ties", () => {
  const script = verdictFor(totals(3, 3, 0, 1, [target("SQL", 3, 3), target("Python", 3, 3)]));
  assert.ok(script !== null);
  assert.doesNotMatch(script, /Least noticed/);
  assert.match(script, /They remembered SQL and Python best\./);
});

test("a term that someone named a part of is not called forgotten", () => {
  const partly = { ...target("Month-end close", 1, 0), partly: 1 };
  const words = headline(totals(1, 1, 0, 0.5, [target("Xero", 1, 1), partly, target("ACCA", 1, 0)]));
  assert.match(words, /They did not name or pick ACCA\.$/);
  assert.doesNotMatch(headline(totals(1, 1, 0, 0, [partly, target("ACCA", 1, 0)])), /any of the terms|Month-end/);
  assert.equal(termNote(partly), "1 named part of it");
  assert.equal(termReadout(partly), "Month-end close: remembered by 0 of 1. 1 named part of it.");
  assert.equal(termNote({ ...target("Month-end close", 3, 1), partly: 2 }), "2 more named part of it");
});

test("results separate cold recall from list-only picks in tone and readout", () => {
  const cold = target("Python", 5, 4, 2);
  const pickedOnly = target("SQL", 5, 3, 0);
  const missed = target("Excel", 5, 0, 0);
  assert.equal(termRecallTone(cold), "remembered");
  assert.equal(termRecallTone(pickedOnly), "picked");
  assert.equal(termRecallTone(missed), "none");

  assert.equal(
    memoryReadout(pickedOnly),
    "SQL: picked from the list by 3 of 5 (none named from memory).",
  );
  assert.equal(
    memoryReadout(cold, true),
    "Python: named from memory by 2 of 5. 2 more picked it from the list.",
  );
  assert.equal(
    memoryReadout(pickedOnly, true),
    "SQL: named from memory by 0 of 5. 3 picked it from the list.",
  );
  assert.equal(
    memoryReadout({ ...target("Xero", 4, 2, 2), kind: "extra" }, true),
    "Xero: named without help by 2 of 4. Not part of the score.",
  );
});
