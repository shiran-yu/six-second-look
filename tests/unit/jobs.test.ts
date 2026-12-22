import assert from "node:assert/strict";
import { test } from "node:test";
import { impliedSkills, occupations, vagueSkills } from "../../shared/lexicon.ts";
import { alike, americanTitles, anyEarlierJobs, anyEmployers, jobFamilies, schools } from "../../shared/jobs.ts";
import { absentFrom, oneOf } from "../../shared/terms.ts";

const listed = (line: string): string[] => line.split("; ");
const labelOf = (entry: string): string => entry.split("|")[0]!;

test("every job in the word lists is in one family", () => {
  const inFamilies = jobFamilies.flatMap(({ jobs }) => listed(jobs));
  assert.equal(new Set(inFamilies).size, inFamilies.length, "a job is in two families");
  const known = new Set(occupations.flatMap(({ titles }) => titles.map((names) => names[0]!)));
  assert.deepEqual([...known].filter((job) => !inFamilies.includes(job)), []);
  assert.deepEqual(inFamilies.filter((job) => !known.has(job)), []);
});

test("every entry is a short label, with at most one country after it", () => {
  const lines = [
    ...jobFamilies.flatMap((family) => Object.values(family)),
    ...schools.map(({ forms }) => forms),
    ...alike,
    anyEarlierJobs,
    anyEmployers,
  ];
  for (const line of lines) {
    const entries = listed(line);
    for (const entry of entries) {
      assert.match(entry, /^[^\s|;][^|;]*(?:\|(?:uk|us))?$/, line);
      const label = labelOf(entry);
      assert.equal(label, label.trim().replace(/\s+/g, " "), label);
      assert.ok(label.length <= 48 && label.split(" ").length <= 5, label);
    }
    const labels = entries.map((entry) => labelOf(entry).toLowerCase());
    assert.equal(new Set(labels).size, labels.length, `a term twice in: ${line}`);
  }
});

test("no ability comes with every job or says too little", () => {
  const isCommon = oneOf([...impliedSkills, ...vagueSkills]);
  const abilities = jobFamilies.flatMap((family) => listed(family.abilities)).map(labelOf);
  assert.deepEqual(abilities.filter(isCommon), []);
});

test("every family has terms to choose from beside its own jobs", () => {
  for (const family of jobFamilies) {
    const isAbsent = absentFrom(listed(family.jobs)[0]!);
    const usable = (line: string): number => listed(line).map(labelOf).filter(isAbsent).length;
    assert.ok(usable(family.abilities) >= 5, `${family.jobs}: ${usable(family.abilities)} abilities`);
    assert.ok(usable(`${family.tools}; ${family.certificates}`) >= 5, `${family.jobs}: too few names`);
    assert.ok(listed(family.earlierJobs).length >= 4, `${family.jobs}: too few earlier jobs`);
    assert.ok(listed(family.employers).length >= 3, `${family.jobs}: too few employers`);
  }
});

test("a British title and its American name are not the same word twice", () => {
  for (const [british, american] of americanTitles) assert.notEqual(british, american);
});
