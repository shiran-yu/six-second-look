import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { parsePastedPosting } from "../../shared/posting.ts";
import { buildTest } from "../../shared/terms.ts";
import { EXAMPLE_POSTING } from "../../src/new/example.ts";
import { linesFromRuns, pageText, rangeBox, runFromItem } from "../../src/new/pageText.ts";
import type { TextLine } from "../../src/new/pageText.ts";
import { privateSpans, redactLines } from "../../src/new/redaction.ts";
import { placeTerms } from "../../src/new/testTerms.ts";

// The steps of src/new/readPage.ts that need no canvas.
async function readExample(): Promise<{ lines: TextLine[]; width: number; height: number }> {
  const file = readFileSync(new URL("../../public/made-up-resume.pdf", import.meta.url));
  const loading = getDocument({ data: new Uint8Array(file), verbosity: 0 });
  const pdf = await loading.promise;
  assert.equal(pdf.numPages, 1);
  const page = await pdf.getPage(1);
  const viewport = page.getViewport({ scale: 1000 / page.getViewport({ scale: 1 }).width });
  const runs = (await page.getTextContent()).items.flatMap((item) => {
    const run = "str" in item ? runFromItem(item, viewport.transform, viewport.scale) : null;
    return run === null ? [] : [run];
  });
  await loading.destroy();
  return { lines: linesFromRuns(runs), width: viewport.width, height: viewport.height };
}

const { lines, ...size } = await readExample();

test("the text of the made-up resume comes out in reading order", () => {
  const text = pageText(lines);
  const order = [
    "Maren Oakfield",
    "Profile",
    "Bright Hollow Foods",
    "Lowmere Garden Centres",
    "Fennimoor Joinery",
    "Qualifications",
    "Languages",
  ].map((words) => text.indexOf(words));
  assert.ok(order.every((at, index) => at > (order[index - 1] ?? -1)), text);
});

test("the contact details on the made-up resume are found", () => {
  const found = lines.flatMap(({ text }) =>
    privateSpans(text).map(({ kind, start, end }) => `${kind} ${text.slice(start, end)}`),
  );
  assert.deepEqual(found, [
    "phone 020 7946 0102",
    "email maren.oakfield@example.com",
    "link www.example.com/maren",
  ]);
});

test("the made-up resume and its posting make a full test, and every term has its place", () => {
  const covers = lines.flatMap((line) =>
    privateSpans(line.text).flatMap(({ start, end }) => rangeBox(line, start, end) ?? []),
  );
  const covered = redactLines(lines, covers);
  assert.doesNotMatch(pageText(covered), /@|7946|www/);

  const posting = parsePastedPosting(EXAMPLE_POSTING);
  assert.equal(posting.title, "Management Accountant");
  for (let seed = 0; seed < 20; seed++) {
    const built = buildTest({ resumeText: pageText(covered), posting, roleTitle: posting.title, seed });
    assert.ok(built.ok);
    assert.equal(built.roleOptions.length, 4);
    const placed = placeTerms(built.terms, covered, size);
    const targets = placed.filter((term) => term.kind === "target");
    assert.equal(targets.length, 7);
    assert.equal(placed.length - targets.length, 5);
    assert.deepEqual(targets.filter((term) => term.box === undefined), []);
  }
});
