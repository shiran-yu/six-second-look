import assert from "node:assert/strict";
import { test } from "node:test";
import { recalledTerms, scoreAnswer, summarise, verdictScript } from "../../shared/score.ts";
import type { AnswerForSummary, Summary } from "../../shared/score.ts";

const terms = [
  { id: "t1", kind: "target" as const },
  { id: "t2", kind: "target" as const },
  { id: "t3", kind: "target" as const },
  { id: "t4", kind: "target" as const },
  { id: "d1", kind: "decoy" as const },
  { id: "d2", kind: "decoy" as const },
];

test("scoreAnswer is hit rate minus false alarm rate", () => {
  assert.deepEqual(scoreAnswer({ terms, tappedIds: ["t1", "t2", "d1"], recalledIds: [] }), {
    hits: 2,
    falseAlarms: 1,
    targets: 4,
    decoys: 2,
    score: 0,
  });
  assert.equal(scoreAnswer({ terms, tappedIds: ["t1", "t2", "t3", "t4"], recalledIds: [] }).score, 1);
  assert.equal(scoreAnswer({ terms, tappedIds: ["d1", "d2"], recalledIds: [] }).score, -1);
  assert.equal(scoreAnswer({ terms, tappedIds: [], recalledIds: [] }).score, 0);
  assert.equal(
    scoreAnswer({ terms, tappedIds: terms.map((term) => term.id), recalledIds: [] }).score,
    0,
    "tapping everything earns nothing",
  );
});

test("scoreAnswer counts a term once, tapped, recalled or both", () => {
  const target = scoreAnswer({ terms, tappedIds: ["t1", "t1"], recalledIds: ["t1", "t2", "unknown"] });
  assert.equal(target.hits, 2);
  assert.equal(target.score, 0.5);

  const named = scoreAnswer({ terms, tappedIds: ["t1", "t2"], recalledIds: ["d1"] });
  assert.equal(named.falseAlarms, 1, "a decoy named from memory is a false alarm");
  assert.equal(named.score, 0);
  const both = scoreAnswer({ terms, tappedIds: ["d1"], recalledIds: ["d1"] });
  assert.equal(both.falseAlarms, 1, "a decoy named and tapped is one false alarm");
});

test("scoreAnswer ignores extras", () => {
  const withExtras = [...terms, { id: "e1", kind: "extra" as const }];
  const input = { tappedIds: ["t1"], recalledIds: ["t2"] };
  assert.deepEqual(
    scoreAnswer({ terms: withExtras, tappedIds: ["t1", "e1"], recalledIds: ["t2", "e1"] }),
    scoreAnswer({ terms, ...input }),
  );
});

test("scoreAnswer does not divide by zero", () => {
  const onlyTargets = terms.filter((term) => term.kind === "target");
  assert.equal(scoreAnswer({ terms: onlyTargets, tappedIds: ["t1"], recalledIds: [] }).score, 0.25);
  assert.deepEqual(scoreAnswer({ terms: [], tappedIds: ["t1"], recalledIds: [] }), {
    hits: 0,
    falseAlarms: 0,
    targets: 0,
    decoys: 0,
    score: 0,
  });
  const repeated = scoreAnswer({ terms: [...terms, ...terms], tappedIds: ["t1"], recalledIds: [] });
  assert.equal(repeated.targets, 4, "a term listed twice is one term");
});

test("recalledTerms finds the targets named in free text", () => {
  const targets = [
    { id: "a", label: "Registered Nurse" },
    { id: "b", label: "Epic" },
    { id: "c", label: "wound care" },
    { id: "d", label: "Harbour Street Infirmary" },
    { id: "e", label: "ACLS" },
    { id: "f", label: "IT" },
  ];
  assert.deepEqual(recalledTerms("an RN who used epic. it said wound-care and something about acls", targets), [
    "a",
    "b",
    "c",
    "e",
  ]);
  assert.deepEqual(recalledTerms("worked at the infirmary on harbour street", targets), ["d"]);
  assert.deepEqual(recalledTerms("", targets), []);
  assert.deepEqual(recalledTerms("nothing I can remember", targets), []);
});

test("recalledTerms does not credit what a reviewer says was not there", () => {
  const labels = ["Excel", "ACCA", "Word", "Kotlin", "Kafka", "Node.js", "Registered Nurse", "Acute Care"];
  const terms = labels.map((label) => ({ id: label, label }));
  const cases: [string, string[]][] = [
    ["no Excel, did not see ACCA", []],
    ["No Excel, Word or ACCA. Kotlin", ["Kotlin"]],
    ["didn\u2019t see any Excel, but ACCA was there", ["ACCA"]],
    ["never saw Kafka; Kotlin", ["Kotlin"]],
    ["neither Excel nor Word", []],
    ["a registered nurse without ACCA, uses Word", ["Word", "Registered Nurse"]],
    ["dont think it said Excel", []],
    ["Excel wasn't there but Word was", ["Word"]],
    ["I saw Kotlin and Excel was missing", ["Kotlin"]],
    ["Excel and Word were missing, Kafka", ["Kafka"]],
    ["Node.js was not mentioned, Kafka", ["Kafka"]],
    ["ACCA not present", []],
    ["Kafka, ACCA not there, Excel absent", ["Kafka"]],
    ["lacked Kotlin", []],
    ["a registered nurse, hardly any Excel", ["Registered Nurse"]],
    ["lacked a photo, Kotlin", ["Kotlin"]],
    ["Kotlin and Kafka, not much else", ["Kotlin", "Kafka"]],
    ["can't remember the rest. Kafka", ["Kafka"]],
    ["nothing except Kotlin", ["Kotlin"]],
    ["not just Excel, also Word", ["Excel", "Word"]],
    ["no Excel\nKotlin", ["Kotlin"]],
    ["did not see ACCA - Kotlin", ["Kotlin"]],
    ["no Kafka. Then I did see Kafka", ["Kafka"]],
    ["acute medicine, personal care", []],
  ];
  for (const [text, expected] of cases) assert.deepEqual(recalledTerms(text, terms), expected, text);

  const started = performance.now();
  for (const text of ["no ".repeat(13_000), "was not ".repeat(5_000), "no a,".repeat(8_000), "x ".repeat(20_000)]) {
    recalledTerms(text, terms);
  }
  assert.ok(performance.now() - started < 5000, "took too long");
});

test("recalledTerms credits a term when a denial is about something else", () => {
  const labels = ["Excel", "Python", "SQL", "Java", "ACCA", "Accountant", "Nurse", "ICU"];
  const terms = labels.map((label) => ({ id: label, label }));
  const cases: [string, string[]][] = [
    ["Not sure, Python or SQL", ["Python", "SQL"]],
    ["Couldn't catch the name, Python, SQL or something", ["Python", "SQL"]],
    ["didn't get the name, accountant, Excel or something like that", ["Excel", "Accountant"]],
    ["I don't know, Python, SQL or both", ["Python", "SQL"]],
    ["no photo, Excel, Python or SQL", ["Excel", "Python", "SQL"]],
    ["without a doubt Excel", ["Excel"]],
    ["can't remember exactly Excel and Python", ["Excel", "Python"]],
    ["nurse with no gaps and ICU experience", ["Nurse", "ICU"]],
    ["I saw Excel and dates were missing", ["Excel"]],
    ["no idea about the rest but Excel", ["Excel"]],
    ["no Excel, did not see ACCA", []],
    ["no Python, SQL or Java", []],
    ["no Python, SQL, or Java", []],
    ["never saw Excel", []],
    ["Excel: no. Python: yes", ["Python"]],
  ];
  for (const [text, expected] of cases) assert.deepEqual(recalledTerms(text, terms), expected, text);
});

function answer(roleCorrect: boolean, call: AnswerForSummary["call"], score: number, isSample = false): AnswerForSummary {
  return { isSample, roleCorrect, call, score };
}

test("summarise counts real answers only", () => {
  const summary = summarise([
    answer(true, "yes", 0.5),
    answer(false, "maybe", 0.25),
    answer(true, "no", 0),
    answer(true, "yes", 1),
    answer(true, "yes", 1, true),
    answer(true, "yes", 1, true),
  ]);
  assert.deepEqual(summary, {
    realCount: 4,
    roleCorrectCount: 3,
    callYesCount: 2,
    callMaybeCount: 1,
    score: 0.4375,
  });
});

test("summarise has no rates without real answers", () => {
  const empty = { realCount: 0, roleCorrectCount: 0, callYesCount: 0, callMaybeCount: 0, score: null };
  assert.deepEqual(summarise([]), empty);
  assert.deepEqual(summarise([answer(true, "yes", 1, true)]), empty);
});

function summaryOf(realCount: number, roleCorrectCount: number, callYesCount: number, score: number): Summary {
  return {
    realCount,
    roleCorrectCount,
    callYesCount,
    callMaybeCount: 0,
    score: realCount === 0 ? null : score,
  };
}

test("verdictScript waits for three real answers", () => {
  assert.equal(verdictScript(summaryOf(0, 0, 0, 0), ["Python"], ["SQL"]), null);
  assert.equal(verdictScript(summaryOf(2, 2, 2, 1), ["Python"], ["SQL"]), null);
  assert.equal(verdictScript(summarise([answer(true, "yes", 1, true), answer(true, "yes", 1, true), answer(true, "yes", 1, true)]), [], []), null);
  assert.notEqual(verdictScript(summaryOf(3, 2, 1, 0.5), ["Python"], ["SQL"]), null);
});

test("verdictScript is built from the numbers", () => {
  assert.equal(
    verdictScript(summaryOf(6, 4, 2, 0.55), ["Python", "Lumen Labs"], ["Docker", "CI/CD"]),
    "6 people saw your page for six seconds each. 4 people picked the right job. 2 people would call you. " +
      "They remembered Python and Lumen Labs best. Least noticed were Docker and CI/CD. " +
      "With wrong picks taken off, the score is 55 out of 100.",
  );
});

test("verdictScript gets singulars, plurals and extremes right", () => {
  const one = verdictScript(summaryOf(5, 1, 1, 0.2), ["Epic"], ["ACLS"])!;
  assert.match(one, /1 person picked the right job\./);
  assert.match(one, /1 person would call you\./);
  assert.match(one, /They remembered Epic best\./);
  assert.match(one, /Least noticed was ACLS\./);
  assert.doesNotMatch(one, /1 people|were ACLS/);

  const all = verdictScript(summaryOf(5, 5, 5, 1), [], [])!;
  assert.equal(
    all,
    "5 people saw your page for six seconds each. All 5 picked the right job. All 5 would call you. " +
      "With wrong picks taken off, the score is 100 out of 100.",
  );

  const none = verdictScript(summaryOf(5, 0, 0, -0.1), ["Epic"], [])!;
  assert.match(none, /Nobody picked the right job\. Nobody would call you\./);
  assert.match(none, /Their answers were no better than tapping at random\.$/);
  assert.doesNotMatch(none, /percent|Least noticed/);
});

test("verdictScript gives counts only below five answers", () => {
  assert.equal(
    verdictScript(summaryOf(4, 2, 1, 0.4), ["Epic"], ["ACLS"]),
    "4 people saw your page for six seconds each. 2 people picked the right job. 1 person would call you. " +
      "They remembered Epic best. Least noticed was ACLS.",
  );
  for (const score of [-1, 0, 0.4, 1]) {
    assert.doesNotMatch(verdictScript(summaryOf(3, 3, 3, score), ["Epic"], ["ACLS"])!, /percent|guess/);
  }
});

test("verdictScript stays under 60 words and has no stray punctuation", () => {
  const long = ["Speech and Language Therapist", "AWS Certified Solutions Architect", "Shipping and Receiving Clerk"];
  const short = ["SQL", "R", "Epic"];
  for (const people of [3, 4, 10, 100, 12345]) {
    for (const correct of [0, 1, 2, people]) {
      for (const yes of [0, 1, 2, people]) {
        for (const score of [-1, 0, 0.004, 0.5, 1]) {
          for (const remembered of [[], short.slice(0, 1), short, long]) {
            for (const missed of [[], long.slice(0, 1), short, long]) {
              const script = verdictScript(summaryOf(people, correct, yes, score), remembered, missed)!;
              const words = script.split(/\s+/).length;
              assert.ok(words < 60, `${words} words: ${script}`);
              assert.doesNotMatch(script, /[!\u2014]|undefined|null|NaN| {2}|\.\./);
              assert.match(script, /^\d+ people saw your page for six seconds each\. /);
            }
          }
        }
      }
    }
  }
});

test("verdictScript names fewer terms when the labels are very long", () => {
  const veryLong = Array.from({ length: 3 }, (_, index) => `term ${index} ${"word ".repeat(12)}`.trim());
  const script = verdictScript(summaryOf(8, 5, 3, 0.4), veryLong, veryLong)!;
  assert.ok(script.split(/\s+/).length < 60);
  assert.match(script, /^8 people saw your page/);
  assert.match(script, /the score is 40 out of 100\.$/);
});

test("verdictScript does not let one endless word through", () => {
  const endless = ["x".repeat(80), "y".repeat(80)];
  const script = verdictScript(summaryOf(8, 5, 3, 0.4), endless, endless)!;
  assert.ok(script.length < 400, `${script.length} characters`);
});

test("hurried spellings and phrases are read as they are meant", () => {
  const named = (text: string) => recalledTerms(text, [{ id: "q", label: "QuickBooks" }, { id: "e", label: "Excel" }]);
  assert.deepEqual(named("no more than quickbooks and excel tbh"), ["q", "e"]);
  assert.deepEqual(named("bookkeeper w/ quick books"), ["q"]);
  assert.deepEqual(named("a teller. excel missing i think"), []);
});

test("verdictScript does not turn a maybe into a no", () => {
  const maybes = { ...summaryOf(3, 3, 0, 0.5), callMaybeCount: 2 };
  assert.match(verdictScript(maybes, ["Python"], ["SQL"]) ?? "", /Nobody said yes to a call, and 2 said maybe\./);
  assert.match(verdictScript(summaryOf(3, 3, 0, 0.5), ["Python"], ["SQL"]) ?? "", /Nobody would call you\./);
});
