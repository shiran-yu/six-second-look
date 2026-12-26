import assert from "node:assert/strict";
import { test } from "node:test";
import { buildTest } from "../../shared/terms.ts";
import { linesFromRuns, pageText, rangeBox, termBox } from "../../src/new/pageText.ts";
import type { TextLine, TextRun } from "../../src/new/pageText.ts";
import {
  COVERED,
  findPrivateBoxes,
  privateSpans,
  redactLines,
  redactText,
} from "../../src/new/redaction.ts";
import { fixtures } from "./fixtures.ts";

const page = {
  data: new Uint8ClampedArray(1000 * 1400 * 4).fill(255),
  width: 1000,
  height: 1400,
};

// One run per word with its space, each row of text on its own row of the page.
function layOut(text: string): TextLine[] {
  const runs: TextRun[] = [];
  text.split("\n").forEach((rowText, row) => {
    let x = 50;
    const words = rowText.match(/\S+\s*/g) ?? [];
    words.forEach((word, index) => {
      const width = word.length * 6;
      runs.push({
        text: word,
        box: { x, y: 40 + row * 20, width, height: 12 },
        upright: true,
        endsLine: index === words.length - 1,
      });
      x += width;
    });
  });
  return linesFromRuns(runs);
}

function found(text: string): string[] {
  return privateSpans(text).map((span) => `${span.kind}: ${text.slice(span.start, span.end)}`);
}

test("emails are found, with or without spaces around the at sign", () => {
  assert.deepEqual(found("Leeds | sarah.baker@example.com | UK"), [
    "email: sarah.baker@example.com",
  ]);
  assert.deepEqual(found("j.o'neil+jobs@mail.example.co.uk."), [
    "email: neil+jobs@mail.example.co.uk",
  ]);
  assert.deepEqual(found("tomas @ example.org"), ["email: tomas @ example.org"]);
});

test("phone numbers are found in the common ways of writing them", () => {
  assert.deepEqual(found("07700 900123"), ["phone: 07700 900123"]);
  assert.deepEqual(found("Tel: +44 20 7946 0958 (mobile)"), ["phone: +44 20 7946 0958"]);
  assert.deepEqual(found("Call (415) 555-0132."), ["phone: (415) 555-0132"]);
  assert.deepEqual(found("415.555.0132 | 415-555-0199"), [
    "phone: 415.555.0132",
    "phone: 415-555-0199",
  ]);
  assert.deepEqual(found("2019 – 2024 07700 900123"), ["phone: 2024 07700 900123"]);
});

test("dates, counts and money are not phone numbers", () => {
  for (const text of [
    "Staff Nurse, 2019 - 2024",
    "2016-2019 2019-2021",
    "2015 – 2018, 2018 – 2021",
    "01.2019 – 03.2021",
    "Sept 2019 to June 2023",
    "Raised £1,250,000 in 2021",
    "Cut costs by 12.5% across 30 sites",
    "Managed 8 patients per shift in a 30-bed unit",
    "Version 3.11.4",
  ]) {
    assert.deepEqual(found(text), [], text);
  }
});

test("links are found with and without a scheme", () => {
  assert.deepEqual(found("See https://example.com/work?id=3."), [
    "link: https://example.com/work?id=3",
  ]);
  assert.deepEqual(found("www.janedoe.co.uk, Leeds"), ["link: www.janedoe.co.uk"]);
  assert.deepEqual(found("LinkedIn.com/in/Jane-Doe | github.com/janedoe"), [
    "link: LinkedIn.com/in/Jane-Doe",
    "link: github.com/janedoe",
  ]);
  assert.deepEqual(found("Portfolio: janedoe.dev/projects"), ["link: janedoe.dev/projects"]);
});

test("tools written like a web address are not links", () => {
  for (const text of [
    "ASP.NET, C# and .NET Core",
    "Node.js, Vue.js, D3.js and Next.js",
    "Realtime updates with socket.io and diagrams in draw.io",
    "Admin for salesforce.com and monday.com",
    "Edited config.yaml and main.py",
    "Worked with the U.S. team, e.g. on sales",
  ]) {
    assert.deepEqual(found(text), [], text);
  }
});

test("an email is one find, not an email and a link", () => {
  assert.deepEqual(found("me@janedoe.dev"), ["email: me@janedoe.dev"]);
});

test("street addresses and postcodes are found", () => {
  assert.deepEqual(found("12 Baker Street, Leeds LS1 4AB"), [
    "address: 12 Baker Street",
    "address: LS1 4AB",
  ]);
  assert.deepEqual(found("Flat 2, 14 Queen's Road"), ["address: Flat 2, 14 Queen's Road"]);
  assert.deepEqual(found("221B Baker St., Apt 4, London"), ["address: 221B Baker St., Apt 4"]);
  assert.deepEqual(found("1600 Pennsylvania Avenue NW, Washington, DC 20500"), [
    "address: 1600 Pennsylvania Avenue",
    "address: DC 20500",
  ]);
  assert.deepEqual(found("PO Box 123, Springfield"), ["address: PO Box 123"]);
});

test("employers and ordinary sentences are not addresses", () => {
  for (const text of [
    "Staff Nurse, Harbour Street Infirmary, Leeds",
    "Trained 4 new starters in place of the old course",
    "Led 3 teams the whole way through a 12 week course",
    "Sales Associate at Northgate Stores, High Street branch",
    "ISO 27001 and ISO 9001 audits",
  ]) {
    assert.deepEqual(found(text), [], text);
  }
});

test("finds in one line come in order and do not overlap", () => {
  const text = "07700 900123 | sarah.baker@example.com | github.com/sbaker | 12 Baker Street";
  const spans = privateSpans(text);
  assert.deepEqual(
    spans.map((span) => span.kind),
    ["phone", "email", "link", "address"],
  );
  for (const [index, span] of spans.entries()) {
    const next = spans[index + 1];
    assert.ok(span.start < span.end);
    if (next !== undefined) assert.ok(span.end <= next.start);
  }
});

test("findPrivateBoxes covers the detail and leaves the words beside it", () => {
  const lines = layOut("Sarah Baker\nLeeds | sarah.baker@example.com | 07700 900123");
  const boxes = findPrivateBoxes(lines, page);
  assert.deepEqual(
    boxes.map((box) => box.kind),
    ["email", "phone"],
  );
  const contactLine = lines[1];
  assert.ok(contactLine !== undefined);
  const email = rangeBox(contactLine, 8, 8 + "sarah.baker@example.com".length);
  const city = rangeBox(contactLine, 0, 5);
  const emailBox = boxes[0]?.box;
  assert.ok(email !== null && city !== null && emailBox !== undefined);
  assert.ok(emailBox.x < email.x && emailBox.x + emailBox.width > email.x + email.width);
  assert.ok(emailBox.y < email.y && emailBox.y + emailBox.height > email.y + email.height);
  assert.ok(emailBox.x > city.x + city.width);
});

test("findPrivateBoxes keeps its boxes on the page", () => {
  const edgeRun: TextRun = {
    text: "sarah.baker@example.com",
    box: { x: 860, y: 1, width: 139, height: 12 },
    upright: true,
    endsLine: true,
  };
  const [found] = findPrivateBoxes(linesFromRuns([edgeRun]), page);
  assert.ok(found !== undefined);
  assert.ok(found.box.x + found.box.width <= page.width);
  assert.ok(found.box.y >= 0);
});

test("redactLines replaces covered characters and keeps every other word", () => {
  const lines = layOut("Sarah Baker\nLeeds | sarah.baker@example.com | 07700 900123");
  const boxes = findPrivateBoxes(lines, page).map((found) => found.box);
  const redacted = redactLines(lines, boxes);
  const text = pageText(redacted);
  assert.equal(text.length, pageText(lines).length);
  assert.ok(!text.includes("@") && !/\d/.test(text));
  // A space beside a box may go with it, so only what can be read is compared.
  const readable = text.replaceAll(COVERED, " ").replace(/ +/g, " ");
  assert.equal(readable, "Sarah Baker\nLeeds | | ");
  // The lines given in are not changed.
  assert.ok(pageText(lines).includes("sarah.baker@example.com"));
});

test("redactLines covers the whole of a turned run a box touches", () => {
  const turned: TextRun = {
    text: "07700 900123",
    box: { x: 20, y: 100, width: 12, height: 80 },
    upright: false,
    endsLine: true,
  };
  const lines = linesFromRuns([turned]);
  const touching = redactLines(lines, [{ x: 10, y: 170, width: 30, height: 30 }]);
  assert.equal(touching[0]?.text, COVERED.repeat(12));
  const apart = redactLines(lines, [{ x: 40, y: 170, width: 30, height: 30 }]);
  assert.equal(apart[0]?.text, "07700 900123");
});

test("a covered term is not in the test and has no box", () => {
  const fixture = fixtures[0];
  assert.ok(fixture !== undefined);
  const lines = layOut(fixture.resume);
  const build = (pageLines: TextLine[]) => {
    const built = buildTest({
      resumeText: pageText(pageLines),
      posting: { title: fixture.role, terms: fixture.postingTerms },
      roleTitle: null,
      seed: 3,
    });
    assert.ok(built.ok);
    return built;
  };

  const open = build(lines);
  const covered = open.terms.find((term) => term.kind === "target");
  assert.ok(covered !== undefined);
  const where = termBox(covered.label, lines);
  assert.ok(where !== null);

  const redacted = redactLines(lines, [where]);
  assert.equal(termBox(covered.label, redacted), null);
  const labels = build(redacted).terms.map((term) => term.label);
  assert.ok(!labels.includes(covered.label), `"${covered.label}" is still in the test`);
});

test("contact details in a resume never become terms", () => {
  for (const fixture of fixtures) {
    const lines = layOut(fixture.resume);
    const boxes = findPrivateBoxes(lines, page).map((found) => found.box);
    const text = pageText(redactLines(lines, boxes));
    assert.ok(!/@|\d{5}/.test(text.split("\n").slice(0, 3).join("\n")), fixture.role);
    assert.equal(text.includes("example.com"), false, fixture.role);
  }
});

test("redactText covers details in pasted text and keeps its length", () => {
  const pasted = "Sarah Baker\nLeeds | sarah.baker@example.com | 07700 900123\nStaff Nurse";
  const redacted = redactText(pasted);
  assert.equal(redacted.length, pasted.length);
  assert.equal(
    redacted,
    `Sarah Baker\nLeeds | ${COVERED.repeat(23)} | ${COVERED.repeat(12)}\nStaff Nurse`,
  );
});

test("streets with other endings are found, and a year before a school is no house number", () => {
  for (const street of [
    "9 Mill Hill", "24 Priory View", "7 The Green", "2 Oak Rise", "31 Beech Croft", "16 Harbour Quay",
    "8 Maple Circle", "8 Maple Cir", "5 Fox Trail", "4 Regent Park", "120 Peachtree Pkwy", "2100 Lake Parkway",
    "Flat 4, 18 Cotham Vale",
  ]) {
    assert.deepEqual(found(`${street}, Bristol`), [`address: ${street}`], street);
  }
  for (const text of [
    "2019 Forest Hill School",
    "June 2019, Forest Hill School",
    "2016 - 2021 Park View Academy",
    "A new approach for 12 Regional Approach groups",
    "Ran 3 parks and 2 green spaces",
    "Year 6 Teacher, Forest Hill Primary School",
    "Band 5 Staff Nurse, Mill View Hospital",
    "Level 3 Childcare, Harrow Green Nursery",
    "Key Stage 2, Forest Hill Primary",
    "Key Stage 2 Forest Hill Primary",
    "2018/19 Forest Hill School",
    "2018-19 Park View Academy",
    "2018\u201319 Park View Academy",
    "09/21 Park View Academy",
    "2021 President's Circle",
    "2022 Presidents Circle Award, top 5% of sales",
    "2023 Pacific Crest Trail",
  ]) {
    assert.deepEqual(found(text), [], text);
  }
});

test("sites with newer endings are found", () => {
  for (const site of [
    "tamsinorrell.studio", "ilse.me", "orell.design", "janedoe.ca", "janedoe.ie", "jane.carrd.co", "tamsin.art/work",
  ]) {
    assert.deepEqual(found(`Portfolio: ${site}`), [`link: ${site}`]);
  }
  assert.deepEqual(found("Node.co, index.me5 and Smith & Co."), []);
});

test("a handle is found when it stands alone on its line", () => {
  assert.deepEqual(found("@tamsin.makes.rooms"), ["link: @tamsin.makes.rooms"]);
  assert.deepEqual(found("  @jo_b "), ["link: @jo_b"]);
  for (const text of ["Work @scale", "@home and @work", "@", "@angular/core"]) {
    assert.deepEqual(found(text), [], text);
  }
});
