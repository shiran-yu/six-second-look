import assert from "node:assert/strict";
import { test } from "node:test";
import { raceWords } from "../../src/look/race.ts";

test("the race is told as it went", () => {
  const over = (count: number) => Array.from({ length: count }, () => 410);
  assert.equal(raceWords([200, ...over(19)]), '1 of 20 got the page. 19 got "410 Gone".');
  assert.equal(raceWords([200, 200, ...over(18)]), '2 of 20 got the page. 18 got "410 Gone".');
  assert.equal(raceWords([...over(18), null, 503]), '0 of 20 got the page. 18 got "410 Gone". 2 got no proper answer, so try again.');
});
