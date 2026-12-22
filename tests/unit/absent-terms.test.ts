// How well absent terms work, measured on 12 invented resumes that no rule was written for.
// Two AI readers judged every absent term with the page in front of them. Two others saw only the
// list of terms and guessed which were on the page. No person took part.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parsePastedPosting } from "../../shared/posting.ts";
import { buildTest } from "../../shared/terms.ts";

type Measured = {
  job: string;
  resume: string;
  posting: string;
  onPage: string[];
  absent: string[];
  readers: { term: string; verdict: "absent" | "suggested" | "said"; why: string }[][];
  guessers: string[][]; // what each of them picked
};

const file = new URL("../data/absent-terms.json", import.meta.url);
const measured = JSON.parse(readFileSync(file, "utf8")) as Measured[];

test("the measured terms are the ones the app chooses today", () => {
  for (const { job, resume, posting, onPage, absent } of measured) {
    const built = buildTest({
      resumeText: resume,
      posting: parsePastedPosting(posting),
      roleTitle: job,
      seed: 1,
    });
    assert.ok(built.ok, job);
    const labels = (kind: string) => built.terms.filter((term) => term.kind === kind).map((term) => term.label);
    assert.deepEqual(labels("target").sort(), [...onPage].sort(), job);
    assert.deepEqual(labels("decoy").sort(), [...absent].sort(), job);
  }
});

test("7 of 60 absent terms were hinted at by the page, and none was on it", () => {
  const verdicts = measured.flatMap(({ absent, readers }) =>
    absent.map((term) => readers.map((reader) => reader.find((row) => row.term === term)?.verdict)),
  );
  assert.equal(verdicts.length, 60);
  assert.equal(verdicts.filter((pair) => pair.includes("suggested")).length, 7);
  assert.equal(verdicts.filter((pair) => pair.includes("said")).length, 0);
});

test("a careful guesser who never saw the page scores more than 50", () => {
  const share = (picked: string[], terms: string[]) =>
    terms.filter((term) => picked.includes(term)).length / terms.length;
  const scores = [0, 1].map((guesser) => {
    const perPage = measured.map(
      ({ onPage, absent, guessers }) => share(guessers[guesser]!, onPage) - share(guessers[guesser]!, absent),
    );
    return Math.round((100 * perPage.reduce((sum, score) => sum + score, 0)) / perPage.length);
  });
  assert.deepEqual(scores, [62, 53]);
});
