import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { parsePastedPosting, parsePosting } from "../../shared/posting.ts";
import { buildTest } from "../../shared/terms.ts";
import { EXAMPLE_POSTING } from "../../src/new/example.ts";
import { linesFromRuns, pageText, rangeBox, runFromItem } from "../../src/new/pageText.ts";
import type { TextLine } from "../../src/new/pageText.ts";
import { privateSpans, redactLines } from "../../src/new/redaction.ts";
import { neverSaid, placeTerms } from "../../src/new/testTerms.ts";

const ADDED = ["NetSuite", "Power BI"]; // what the second made-up resume says and the first does not

// The steps of src/new/readPage.ts that need no canvas.
async function readExample(name: string): Promise<{ lines: TextLine[]; width: number; height: number }> {
  const file = readFileSync(new URL(`../../public/${name}`, import.meta.url));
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

const coversOf = (page: TextLine[]) =>
  page.flatMap((line) =>
    privateSpans(line.text).flatMap(({ start, end }) => rangeBox(line, start, end) ?? []),
  );

const { lines, ...size } = await readExample("made-up-resume.pdf");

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
  const covered = redactLines(lines, coversOf(lines));
  assert.doesNotMatch(pageText(covered), /@|7946|www/);

  const posting = parsePastedPosting(EXAMPLE_POSTING);
  assert.equal(posting.title, "Management Accountant");
  assert.equal(posting.employer, "Harrowell Homeware");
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

test("the second made-up resume is read as a new version of the first, and its two new terms are tested", async () => {
  const changed = await readExample("made-up-resume-2.pdf");
  const textOf = (page: TextLine[]) => pageText(redactLines(page, coversOf(page)));
  const [before, now] = [textOf(lines), textOf(changed.lines)];
  assert.deepEqual(neverSaid(ADDED, before), ADDED);
  assert.deepEqual(neverSaid(ADDED, now), []);

  const posting = parsePastedPosting(EXAMPLE_POSTING);
  for (let seed = 0; seed < 20; seed++) {
    const first = buildTest({ resumeText: before, posting, roleTitle: posting.title, seed });
    assert.ok(first.ok);
    const second = buildTest({
      resumeText: now,
      posting,
      roleTitle: posting.title,
      seed: seed + 100,
      earlier: {
        roleOptions: first.roleOptions,
        terms: first.terms,
        missingTerms: first.missingTerms,
      },
    });
    assert.ok(second.ok);
    const targets = placeTerms(second.terms, changed.lines, changed).filter(
      (term) => term.kind === "target",
    );
    assert.equal(targets.length, 7);
    assert.deepEqual(targets.slice(0, 2).map((term) => term.label).sort(), ADDED);
    for (const { label, box } of targets) assert.ok(box !== undefined, label);
    for (const { label, box } of targets.slice(0, 2)) assert.ok(box!.y < 0.35, `${label} is high on the page`);
  }
});

test("the made-up posting behind the example link changes what the same resume is tested on", () => {
  const html = readFileSync(new URL("../../public/made-up-posting.html", import.meta.url), "utf8");
  const posting = parsePosting({ html, markdown: null, url: "https://site.example/made-up-posting.html" });
  assert.equal(posting.title, "Finance Manager");
  assert.equal(posting.employer, "Pellworth Bakeries");
  const resumeText = pageText(redactLines(lines, coversOf(lines)));
  const built = buildTest({ resumeText, posting, roleTitle: "Finance Manager", seed: 0.5 });
  assert.ok(built.ok);
  const asked = built.terms.filter((term) => term.kind === "target" && term.asked);
  assert.ok(asked.length >= 5, asked.map((term) => term.label).join(", "));
  // Payroll is left out only when one of the three other job titles would give it away.
  let leftOut = 0;
  for (let seed = 0; seed < 100; seed++) {
    const other = buildTest({ resumeText, posting, roleTitle: "Finance Manager", seed });
    assert.ok(other.ok);
    if (other.terms.some((term) => term.kind === "target" && term.label === "payroll")) continue;
    assert.match(other.roleOptions.join(), /Payroll/, `seed ${seed}`);
    leftOut += 1;
  }
  assert.ok(leftOut < 25, `${leftOut} of 100`);
  assert.deepEqual(neverSaid(built.missingTerms, resumeText), ["CIPP"]);
});
