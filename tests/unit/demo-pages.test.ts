import assert from "node:assert/strict";
import { test } from "node:test";
import { buildDemoPages, buildPrint } from "../../scripts/demo/build.ts";
import { problemsWith } from "../../scripts/demo/check.ts";
import { demoResumes } from "../../scripts/demo/resumes.ts";
import { demoPages } from "../../shared/demo/pages.ts";
import { practiceWords } from "../../shared/demo/practice.ts";
import { demoPrint } from "../../shared/demo/print.ts";
import type { DemoPage } from "../../shared/demo/types.ts";
import { recalledTerms } from "../../shared/score.ts";

// The thumbnail's bytes depend on the zlib inside Node, and the fingerprint covers them.
function comparable({ blurDataUrl, fingerprint, ...page }: DemoPage): Omit<DemoPage, "blurDataUrl" | "fingerprint"> {
  assert.match(blurDataUrl, /^data:image\/png;base64,/);
  assert.match(fingerprint, /^[0-9a-f]{16}$/);
  return page;
}

test("the written demo pages are the ones the script builds", () => {
  assert.deepEqual(
    demoPages.map(comparable),
    buildDemoPages().map(comparable),
    "shared/demo/pages.ts is out of date: run npm run demo:build",
  );
  assert.deepEqual(demoPrint, buildPrint(), "shared/demo/print.ts is out of date: run npm run demo:build");
});

for (const page of demoPages) {
  test(`${page.slug}: every mark is on its words and no decoy is on the page`, () => {
    assert.deepEqual(problemsWith(page), []);
  });
}

test("the page check notices a moved mark, a decoy on the page and a wrong missing term", () => {
  const page = demoPages[0]!;
  const [first, ...others] = page.terms;
  const moved = { ...page, terms: [{ ...first!, box: { ...first!.box!, y: first!.box!.y + 0.02 } }, ...others] };
  assert.equal(problemsWith(moved).length, 1);
  const decoy = { label: "Staff Nurse", kind: "decoy" as const, asked: false };
  assert.equal(problemsWith({ ...page, terms: [...page.terms, decoy] }).length, 1);
  assert.equal(problemsWith({ ...page, missingTerms: ["vital signs"] }).length, 1);
});

test("every demo page has five decoys and marks its extras", () => {
  for (const { slug, terms } of demoPages) {
    const decoys = terms.filter((term) => term.kind === "decoy");
    assert.equal(decoys.length, 5, slug);
    const extras = terms.filter((term) => term.kind === "extra");
    assert.ok(extras.length >= 8, `${slug}: ${extras.length} extras`);
    assert.ok(extras.every((term) => term.box !== undefined), slug);
  }
});

test("no sample answer taps an extra, which is never shown", () => {
  for (const { slug, samples, terms } of demoPages) {
    for (const { tapped } of samples) {
      for (const index of tapped) assert.notEqual(terms[index]!.kind, "extra", slug);
    }
  }
});

// In units of a page 595 wide. Smaller type cannot be read on a phone held sideways.
test("the print is large enough to read", () => {
  const smallestBody: Record<string, number> = { "demo-1": 11, "demo-2": 10, "demo-3": 11 };
  for (const { slug, layout } of demoResumes) {
    const scale = 595 / layout.width;
    assert.ok(layout.bodySize * scale >= smallestBody[slug]!, `${slug}: body ${layout.bodySize}`);
    const smallest = Math.min(...layout.lines.map((line) => line.style.size));
    assert.ok(smallest * scale >= 9.7, `${slug}: smallest print ${smallest}`);
  }
});

test("some sample answers name a term in their own words", () => {
  for (const { slug, samples, terms } of demoPages) {
    const targets = terms.filter((term) => term.kind === "target").map(({ label }) => ({ id: label, label }));
    const naming = samples.filter(({ remembered }) => recalledTerms(remembered ?? "", targets).length > 0);
    assert.ok(naming.length > 0, slug);
  }
});

test("on every example five practice readers name some terms more often than others, and no decoy", () => {
  for (const { slug, terms } of demoPages) {
    const words = practiceWords(slug);
    assert.equal(new Set(words).size, 5, slug);
    const namedBy = (kind: string) =>
      terms
        .filter((term) => term.kind === kind)
        .map(({ label }) => words.filter((said) => recalledTerms(said, [{ id: label, label }]).length > 0).length)
        .filter((count) => count > 0);
    assert.ok(new Set(namedBy("target")).size > 1, `${slug}: ${namedBy("target")}`);
    assert.deepEqual(namedBy("decoy"), [], slug);
  }
});
