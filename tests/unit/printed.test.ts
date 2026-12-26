import assert from "node:assert/strict";
import { test } from "node:test";
import { demoPages } from "../../shared/demo/pages.ts";
import { demoPrint } from "../../shared/demo/print.ts";
import { countWritten, joinRuns, printedPlaces, writtenRuns } from "../../shared/printed.ts";

const restaurant = demoPrint["demo-3"]!;
const nurse = demoPrint["demo-1"]!;

function labels(text: string, page = restaurant, shown: { label: string }[] = []): string[] {
  return printedPlaces(page, writtenRuns(text, page), shown).map(({ label }) => label);
}

test("what a reader wrote is found on the page, in the order it was written", () => {
  assert.deepEqual(labels("Restaurant manager, runs a team of 26, sales grew"), ["restaurant", "Manager", "team of 26", "sales"]);
  assert.deepEqual(labels("tea rooms, hotel bar, up 18%"), ["tea rooms", "hotel bar", "18%"]);
  assert.deepEqual(labels("nurse in a hospital, nights", nurse).map((label) => label.toLowerCase()), ["nurse", "hospital", "nights"]);
  assert.deepEqual(labels("a 28 bed unit", nurse), ["28-bed unit"]);
  assert.deepEqual(labels("Quince and Cinder"), ["Quince & Cinder"]);
});

test("words that are not there, and words that say nothing, are left out", () => {
  assert.deepEqual(labels("chef, python, violin, astronaut in London"), []);
  assert.deepEqual(labels("good people who worked well, 5 years of experience, I have no idea"), []);
  assert.deepEqual(labels(""), []);
});

test("a word that is printed often is meant where the rest of the answer stands", () => {
  const at = (text: string) => printedPlaces(restaurant, writtenRuns(text, restaurant), []).find(({ label }) => label === "Manager")!.boxes[0]!.y;
  const general = demoPages.find(({ slug }) => slug === "demo-3")!.terms.find(({ label }) => label === "General Manager")!.box!;
  assert.ok(Math.abs(at("manager, team of 26") - general.y) < 0.01);
  assert.ok(Math.abs(at("manager") - general.y) > 0.05, "alone it is the first one on the page");
});

test("what they say was not there stays dark, and so do remarks about the look", () => {
  const engineer = demoPrint["demo-2"]!;
  assert.deepEqual(labels("not a nurse", nurse), []);
  assert.deepEqual(labels("no kafka, I didn't see Kubernetes", engineer), []);
  assert.deepEqual(labels("I had to go fast and forgot the rest", engineer), []);
  assert.deepEqual(labels("I ran out of time, it was hard to read"), []);
  assert.deepEqual(labels("python, go", engineer).map((label) => label.toLowerCase()), ["python", "go"]);
});

test("other ways to write a word find it", () => {
  const engineer = demoPrint["demo-2"]!;
  assert.deepEqual(labels("hardworking, tearooms").map((label) => label.toLowerCase()), ["hard-working", "tea rooms"]);
  assert.deepEqual(labels("driving license, a team of twenty six"), ["driving licence", "team of 26"]);
  assert.deepEqual(labels("REST API, on-call, back-end engineer, card authorisation", engineer), ["REST APIs", "on-call", "Backend Engineer", "Card authorization"]);
  assert.deepEqual(labels("seven years, 2018 – 2021", nurse), ["seven years", "2018 – 2021"]);
  assert.deepEqual(labels("Rosalind, general manager"), ["Rosalind", "General Manager"]);
});

test("a long answer is counted and shown to its end", () => {
  const tools = "Kotlin, Java, Go, Python, SQL, TypeScript, Bash, PostgreSQL, Kafka, Redis, DynamoDB, Elasticsearch, AWS, Kubernetes, Docker, Terraform, Jenkins, Linux, Grafana, Prometheus";
  const engineer = demoPrint["demo-2"]!;
  assert.equal(countWritten(engineer, writtenRuns(tools, engineer)).written, 20);
  assert.equal(labels(tools, engineer).length, 20);
});

test("a phrase around a shown term keeps its other words", () => {
  const term = demoPages.find(({ slug }) => slug === "demo-3")!.terms.find(({ label }) => label === "First Aid")!;
  const runs = writtenRuns("a full clean driving licence and a first aid at work certificate", restaurant);
  assert.deepEqual(printedPlaces(restaurant, runs, [term]).map(({ label }) => label), ["full clean driving licence", "Work certificate"]);
});

test("nothing is written twice", () => {
  assert.deepEqual(labels("hotel, hotel bar, bar"), ["hotel bar"]);
  assert.deepEqual(labels("front of house, sales", restaurant, [{ label: "front of house" }]), ["sales"]);
  const [run] = writtenRuns("team of 26", restaurant);
  const box = printedPlaces(restaurant, [run!], [])[0]!.boxes[0]!;
  assert.deepEqual(printedPlaces(restaurant, [run!], [{ label: "another term", box }]), []);
});

test("words that were heard stay when the sentence goes on", () => {
  const first = writtenRuns("waitress", restaurant);
  const joined = joinRuns(first, writtenRuns("tea rooms", restaurant), restaurant);
  assert.deepEqual(printedPlaces(restaurant, joined, []).map(({ label }) => label), ["Waitress", "Tea Rooms"]);
});

test("the words of a page are counted as they stand between spaces", () => {
  assert.deepEqual(countWritten(restaurant, writtenRuns("team of 26, hard-working", restaurant)), { written: 4, all: 384 });
  for (const { slug, svg } of demoPages) {
    // The pieces of a line are drawn apart, so punctuation can stand alone there.
    const text = [...svg.matchAll(/<text[^>]*>([^<]*)</g)].map((match) => match[1]!.replaceAll("&amp;", "&")).join(" ");
    const drawn = text.split(/\s+/).filter((word) => /[\p{L}\p{N}&]/u.test(word)).length;
    assert.ok(Math.abs(countWritten(demoPrint[slug]!, []).all - drawn) <= 3, `${slug}: ${drawn} words drawn`);
  }
});

test("every tested term is found where its mark stands", () => {
  for (const page of demoPages) {
    const print = demoPrint[page.slug]!;
    for (const { label, box } of page.terms) {
      if (box === undefined) continue;
      const places = printedPlaces(print, writtenRuns(label, print), []);
      const isThere = places.some(({ boxes }) => boxes.some((own) => Math.abs(own.y - box.y) < 0.001 && Math.abs(own.x + own.width - box.x - box.width) < 0.001));
      const isElsewhere = page.svg.split(label).length > 2;
      assert.ok(isThere || isElsewhere, `${page.slug}: ${label}`);
    }
  }
});
