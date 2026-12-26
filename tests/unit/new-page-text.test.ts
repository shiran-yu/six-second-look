import assert from "node:assert/strict";
import { test } from "node:test";
import { buildTest } from "../../shared/terms.ts";
import {
  linesFromRuns,
  pageText,
  rangeBox,
  runFromItem,
  termBox,
} from "../../src/new/pageText.ts";
import type { TextLine, TextRun } from "../../src/new/pageText.ts";
import { fixtures } from "./fixtures.ts";

// A US Letter page drawn 1000 pixels wide, as pdf.js describes it.
const scale = 1000 / 612;
const viewportTransform = [scale, 0, 0, -scale, 0, 792 * scale];

const ROW_HEIGHT = 20;
const TOP_MARGIN = 40;

function run(text: string, x: number, y: number, width: number, endsLine = false): TextRun {
  return { text, box: { x, y, width, height: 12 }, upright: true, endsLine };
}

// One run per word with its space, each row of text on its own row of the page.
function layOut(text: string): TextLine[] {
  const runs: TextRun[] = [];
  text.split("\n").forEach((rowText, row) => {
    let x = 50;
    const words = rowText.match(/\S+\s*/g) ?? [];
    words.forEach((word, index) => {
      const width = word.length * 6;
      runs.push(run(word, x, TOP_MARGIN + row * ROW_HEIGHT, width, index === words.length - 1));
      x += width;
    });
  });
  return linesFromRuns(runs);
}

function closeTo(actual: number, expected: number): void {
  assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} is not ${expected}`);
}

test("runFromItem places level text above and below its baseline", () => {
  const placed = runFromItem(
    { str: "Staff Nurse", transform: [12, 0, 0, 12, 72, 700], width: 60, hasEOL: true },
    viewportTransform,
    scale,
  );
  assert.ok(placed !== null);
  const baseline = (792 - 700) * scale;
  closeTo(placed.box.x, 72 * scale);
  closeTo(placed.box.width, 60 * scale);
  closeTo(placed.box.y, baseline - 0.85 * 12 * scale);
  closeTo(placed.box.height, 1.1 * 12 * scale);
  assert.equal(placed.upright, true);
  assert.equal(placed.endsLine, true);
});

test("runFromItem marks turned text and boxes the whole of it", () => {
  // Text running up the page: the baseline points along the PDF y axis.
  const placed = runFromItem(
    { str: "References", transform: [0, 12, -12, 0, 40, 100], width: 60, hasEOL: false },
    viewportTransform,
    scale,
  );
  assert.ok(placed !== null);
  assert.equal(placed.upright, false);
  closeTo(placed.box.height, 60 * scale);
  closeTo(placed.box.width, 1.1 * 12 * scale);
});

test("runFromItem tidies the text the way term labels are tidied", () => {
  const placed = runFromItem(
    { str: "ﬁnance\u00ad  team\u200b", transform: [10, 0, 0, 10, 0, 0], width: 50, hasEOL: false },
    viewportTransform,
    scale,
  );
  assert.equal(placed?.text, "finance team");
});

test("runFromItem drops items with no size", () => {
  const item = { str: "x", transform: [12, 0, 0, 12, 0, 0], width: 0, hasEOL: false };
  assert.equal(runFromItem(item, viewportTransform, scale), null);
  assert.equal(
    runFromItem({ ...item, width: 5, transform: [0, 0, 0, 0, 0, 0] }, viewportTransform, scale),
    null,
  );
});

test("linesFromRuns joins runs that touch and adds a space across a small gap", () => {
  const lines = linesFromRuns([
    run("Regist", 50, 40, 36),
    run("ered", 86, 40, 24),
    run("Nurse", 114, 40, 30),
  ]);
  assert.equal(lines.length, 1);
  assert.equal(lines[0]?.text, "Registered Nurse");
});

test("linesFromRuns does not double a space the file already gives", () => {
  const lines = linesFromRuns([
    run("Wound ", 50, 40, 36),
    run(" ", 86, 40, 4),
    run(" care", 90, 40, 30),
  ]);
  assert.equal(lines[0]?.text, "Wound care");
});

test("linesFromRuns starts a new line at a column gap, a new row and an end of line", () => {
  const lines = linesFromRuns([
    run("Python", 50, 40, 36),
    run("Senior Engineer", 400, 40, 90),
    run("Leeds", 50, 60, 30, true),
    run("2019", 82, 60, 24),
  ]);
  assert.deepEqual(
    lines.map((line) => line.text),
    ["Python", "Senior Engineer", "Leeds", "2019"],
  );
  assert.equal(pageText(lines), "Python\nSenior Engineer\nLeeds\n2019");
});

test("linesFromRuns keeps turned text on a line of its own", () => {
  const turned: TextRun = { ...run("References", 86, 40, 12), upright: false };
  const lines = linesFromRuns([run("Skills", 50, 40, 36), turned, run("SQL", 98, 40, 18)]);
  assert.equal(lines.length, 3);
});

test("rangeBox gives each character its share of the run", () => {
  const [line] = linesFromRuns([run("aaaaaaaaaa", 100, 40, 100)]);
  assert.ok(line !== undefined);
  assert.deepEqual(rangeBox(line, 2, 5), { x: 120, y: 40, width: 30, height: 12 });
  assert.equal(rangeBox(line, 10, 12), null);
});

test("rangeBox gives narrow letters less room than wide ones", () => {
  const [line] = linesFromRuns([run("illWWW", 0, 0, 66)]);
  assert.ok(line !== undefined);
  const narrow = rangeBox(line, 0, 3);
  const wide = rangeBox(line, 3, 6);
  assert.ok(narrow !== null && wide !== null);
  assert.ok(narrow.width < wide.width / 3);
  closeTo(narrow.width + wide.width, 66);
});

test("rangeBox spans runs and takes the whole of a turned run", () => {
  const [line] = linesFromRuns([run("Wound ", 50, 40, 36), run("care", 86, 42, 24)]);
  assert.ok(line !== undefined);
  assert.deepEqual(rangeBox(line, 0, 10), { x: 50, y: 40, width: 60, height: 14 });

  const turned: TextRun = { ...run("References", 20, 100, 12), upright: false };
  const [turnedLine] = linesFromRuns([turned]);
  assert.ok(turnedLine !== undefined);
  assert.deepEqual(rangeBox(turnedLine, 2, 4), turned.box);
});

test("termBox gives the highest of several places, in whatever order the file lists them", () => {
  const lines = linesFromRuns([run("Terraform", 200, 600, 80, true), run("Terraform", 20, 90, 80, true)]);
  assert.equal(termBox("Terraform", lines)?.y, 90);
});

test("termBox finds whole words only", () => {
  const lines = layOut("JavaScript and Java\nASP.NET, .NET and C++");
  const java = termBox("Java", lines);
  assert.ok(java !== null);
  // "JavaScript and " is 15 characters of 6 pixels before it, give or take letter widths.
  assert.ok(java.x > 50 + 12 * 6);
  const dotNet = termBox(".NET", lines);
  assert.ok(dotNet !== null && dotNet.y === TOP_MARGIN + ROW_HEIGHT);
  assert.ok(dotNet.x > 50 + 8 * 6);
  assert.ok(termBox("C++", lines) !== null);
  assert.equal(termBox("Script", lines), null);
  assert.equal(termBox("Kotlin", lines), null);
  assert.equal(termBox("", lines), null);
});

test("every target of a built test has a box on the row that says it, and no decoy has one", () => {
  for (const fixture of fixtures) {
    const lines = layOut(fixture.resume);
    const built = buildTest({
      resumeText: pageText(lines),
      posting: { title: fixture.role, terms: fixture.postingTerms },
      roleTitle: null,
      seed: 7,
    });
    assert.ok(built.ok, `${fixture.role}: no test was built`);
    const rows = fixture.resume.split("\n");
    for (const term of built.terms) {
      const box = termBox(term.label, lines);
      if (term.kind === "decoy") {
        assert.equal(box, null, `${fixture.role}: decoy "${term.label}" has a box`);
        continue;
      }
      assert.ok(box !== null, `${fixture.role}: target "${term.label}" has no box`);
      const row = rows[(box.y - TOP_MARGIN) / ROW_HEIGHT] ?? "";
      assert.ok(
        row.replace(/\s+/g, " ").includes(term.label),
        `${fixture.role}: "${term.label}" is boxed on the row "${row}"`,
      );
      assert.ok(box.width > 0 && box.x >= 50);
    }
  }
});

test("a letter-spaced heading gives no terms, and its line keeps its place", () => {
  const headings = [
    "E X P E R I E N C E", "E D U C AT I O N", "D ATA A N A LY S T", "C A R E E R & A W A R D S", "W O R K", "A R T S",
    "C A R E E R :", "E X P E R I E N C E 2 0 1 9", "I N T E R N S H I P S / P R O J E C T S",
  ];
  for (const heading of headings) {
    const lines = layOut(`Ada Lind\n${heading}\nTableau`);
    assert.equal(lines[1]?.text, heading);
    assert.equal(pageText(lines), "Ada Lind\n\nTableau", heading);
  }
  for (const kept of [
    "R", "C R SQL PHP AWS", "SQL, R, C", "J P R SMITH", "PLAN A B C", "I N T R O to R", "C / R / SQL", "C / R / D",
    "R & D", "R - 5",
  ]) {
    assert.equal(pageText(layOut(kept)), kept);
  }
});

test("a covered part of a letter-spaced heading does not bring its letters back", () => {
  const line = { text: "R E █████ E N C E S", pieces: [] };
  assert.equal(pageText([line]), "");
  assert.equal(pageText([{ text: "█████ R", pieces: [] }]), "█████ R");
});

test("R is on the page only when the page says it outside its headings", () => {
  const page = (skills: string) =>
    layOut(
      `Ada Lind\n\nE X P E R I E N C E\nData Analyst, Lumen Labs\nReporting Analyst, Quill Foods\n\nS K I L L S\n${skills}`,
    );
  const built = (lines: TextLine[]) => {
    const posting = { title: "Data Analyst", terms: ["R", "Python", "SQL"] };
    const test = buildTest({ resumeText: pageText(lines), posting, roleTitle: null, seed: 1 });
    assert.ok(test.ok);
    return test;
  };
  const without = page("SQL, Python, Tableau");
  assert.deepEqual(built(without).missingTerms, ["R"]);
  const withR = page("SQL, Python, R, Tableau");
  assert.deepEqual(built(withR).missingTerms, []);
  assert.ok(built(withR).terms.some(({ label, kind }) => label === "R" && kind === "target"));
  // The box goes to the skill and not to the R of the heading above it.
  assert.equal(termBox("R", withR)?.y, TOP_MARGIN + 7 * ROW_HEIGHT);
  assert.equal(termBox("R", without), null);
});
