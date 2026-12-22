import assert from "node:assert/strict";
import { test } from "node:test";
import { closeTerms, everydayWords, looseWords, productFamilies, suggestions } from "../../shared/related.ts";
import { inWordLists } from "../../shared/terms.ts";

test("every suggested term is one the word lists know", () => {
  const unknown = suggestions.flatMap(({ suggests }) => suggests).filter((term) => !inWordLists(term));
  assert.deepEqual(unknown, []);
});

test("every group of close terms has at least two the word lists know", () => {
  for (const group of [...closeTerms, ...productFamilies]) assert.ok(group.filter(inWordLists).length >= 2, group.join(", "));
});

test("no list repeats itself", () => {
  const lists = [...closeTerms, ...productFamilies, ...suggestions.flatMap(({ seen, suggests }) => [seen, suggests]), looseWords, everydayWords];
  for (const list of lists) assert.equal(new Set(list).size, list.length, list.join(", "));
});
