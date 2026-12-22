import assert from "node:assert/strict";
import { test } from "node:test";
import { closeTerms, everydayWords, looseWords, productFamilies, suggestions } from "../../shared/related.ts";
import { jobFamilies } from "../../shared/jobs.ts";
import { inWordLists, oneOf } from "../../shared/terms.ts";

const isInJobs = oneOf(jobFamilies.flatMap((family) => Object.values(family).join("; ").split("; ")).map((entry) => entry.split("|")[0]!));
const isKnown = (term: string): boolean => inWordLists(term) || isInJobs(term);

test("every suggested term is one the word lists or the job families know", () => {
  const unknown = suggestions.flatMap(({ suggests }) => suggests).filter((term) => !isKnown(term));
  assert.deepEqual(unknown, []);
});

test("every group of close terms has at least two that are known", () => {
  for (const group of [...closeTerms, ...productFamilies]) assert.ok(group.filter(isKnown).length >= 2, group.join(", "));
});

test("no list repeats itself", () => {
  const lists = [...closeTerms, ...productFamilies, ...suggestions.flatMap(({ seen, suggests }) => [seen, suggests]), looseWords, everydayWords];
  for (const list of lists) assert.equal(new Set(list).size, list.length, list.join(", "));
});
