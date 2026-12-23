// What first answers are credited with, in full and in part, on the 3 example pages and 12 invented resumes.
// The 59 answers were typed by an AI, half of them near a tested term and not equal to it. No person took part.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { demoPages } from "../../shared/demo/pages.ts";
import { partlyNamed, recalledTerms } from "../../shared/score.ts";
import { namedTerms, partlyNamedTerms } from "../../shared/terms.ts";

const file = new URL("../data/absent-terms.json", import.meta.url);
const resumes = JSON.parse(readFileSync(file, "utf8")) as { onPage: string[]; absent: string[] }[];
const labelsOf = (page: (typeof demoPages)[number], kind: string): string[] =>
  page.terms.filter((term) => term.kind === kind).map((term) => term.label);
const pages = [
  ...demoPages.map((page) => ({ onPage: labelsOf(page, "target"), absent: labelsOf(page, "decoy") })),
  ...resumes,
];

// Page, answer, terms named in full, terms named in part.
const answers: [number, string, string[], string[]][] = [
  [0, "A staff nurse with NMC and life support training", [], ["NMC Registration", "Immediate Life Support"]],
  [0, "nurse, triage, cannulas", ["Triage"], []],
  [0, "Acute ward, IV something, nursing", [], ["Acute Medical Unit"]],
  [0, "acute medical unit and IV therapies", ["IV therapy", "Acute Medical Unit"], []],
  [0, "worked in healthcare, basic life support", [], []],
  [0, "hospital called Tarnley, vital signs", [], []],
  [1, "payments engineer, PCI and Kotlin", ["PCI DSS", "Kotlin"], []],
  [1, "software engineering, postgres, kubernetes", ["PostgreSQL", "Kubernetes"], []],
  [1, "Marlow university, java and python", [], ["Marlow Falls University"]],
  [1, "a university, lots of software", [], []],
  [2, "waitress, rotas, front of house", ["front of house", "Waitress"], ["rota planning"]],
  [2, "food hygene, a hotel, first aid", ["First Aid"], []],
  [2, "Lantern something hotel and a licence", [], ["The Lantern Yard Hotel"]],
  [2, "restaurant, food, planning, a manager", [], []],
  [2, "planned the rota, school in Marlbeck", [], ["rota planning"]],
  [3, "airflow, snow flake, AWS", ["Airflow"], ["AWS Certified Solutions Architect"]],
  [3, "AWS certified, pyspark, month end", ["PySpark"], ["AWS Certified Solutions Architect"]],
  [3, "some parcel company in Rotterdam. Snowflake", ["Snowflake"], []],
  [3, "Quillmere, BI, dutch", [], ["Quillmere Parcels"]],
  [3, "data engineer with python and a certified something", ["Python"], []],
  [4, "occupational therapist, HCPC, home visit", ["Home visits"], ["HCPC registered"]],
  [4, "OT, Harrowmoor hospital, manual handling", [], ["Harrowmoor Teaching Hospitals NHS"]],
  [4, "NHS, visits, handling, learning", [], []],
  [4, "moving & handling, stroke unit", ["Moving and handling"], []],
  [5, "primary school teacher, key stage two, QTS", ["QTS"], ["Key Stage 2"]],
  [5, "KS2, SEN, Pottlebridge", ["Key Stage 2"], ["Pottlebridge Primary School"]],
  [5, "Year 4 teacher, primary school, stages, first aid", [], []],
  [5, "first aid for children, safe guarding", [], []],
  [6, "TWIC, dangerous goods, a community college", ["Dangerous Goods"], ["TWIC card"]],
  [6, "Bayou college, cargo wise, excel", ["Excel"], ["Bayou Crossing Community College"]],
  [6, "hazardous goods, import, fcl", ["FCL"], []],
  [6, "TWIC and data entry", [], ["TWIC card"]],
  [7, "content, landing page, google", ["Landing pages"], []],
  [7, "Munster, google doc, Klaviyo", ["Klaviyo", "Google Docs"], ["Munster Atlantic College"]],
  [7, "writer, pages of words, google analytics", ["Words"], []],
  [8, "external auditing, ACCA, Tamarisk", ["external audit", "ACCA"], ["Tamarisk Wold LLP"]],
  [8, "audit manager, food and beverage, a university in the Straits", ["F&B"], ["Straits Meridian University"]],
  [8, "internal audit, statements, risk", [], []],
  [8, "financial statement, assets, excel", [], []],
  [9, "electrician, heights, EWP, switch boards", ["EWP"], ["Working at heights"]],
  [9, "A grade licence, electrical contracting, Barwon", [], ["Barwon Heads Trade College"]],
  [9, "electrical work, college, tools", [], []],
  [9, "worked at height, heat pumps", [], ["Working at heights", "heat pump installation"]],
  [10, "SHRM, HR generalist, FMLA, mental health", ["FMLA", "HR GENERALIST"], ["SHRM-CP"]],
  [10, "HR, sales, a university in Ohio", [], []],
  [10, "Scioto university, HR coordinator, payroll", ["HR coordinators"], ["Scioto Plains University"]],
  [11, "ux design, figma, interactions", ["Figma"], []],
  [11, "designing interactions, HTML, Sundhavre", ["HTML"], ["Sundhavre Systems"]],
  [11, "system design, English and swedish", ["English"], []],
  [12, "front of house manager, Copper something, first aid", ["front of house", "First Aid"], ["The Copper Marrow"]],
  [12, "managed a restaurant, floor, bar, wine WSET", [], []],
  [12, "the house wine, silver, french", ["French"], ["silver service"]],
  [13, "Steinfurt lab, ICP, chromatographs", [], ["Steinfurt Umweltlabor GmbH", "ICP-MS"]],
  [13, "water tests, ISO, fire", [], []],
  [13, "lab technician, water, safety, analysis", [], []],
  [14, "lettings, property, valuation, driving", ["Lettings", "valuations"], []],
  [14, "estate agency, letting negotiator, license to drive", ["Lettings Negotiator", "Lettings"], []],
  [14, "no driving licence, some luxury", [], ["luxury homes"]],
  [14, "Slough, real estate, homes, management", ["Slough"], []],
];

test("59 first answers name 43 terms in full and 32 in part", () => {
  let [full, part, absentInPart] = [0, 0, 0];
  for (const [index, words, named, partly] of answers) {
    const { onPage, absent } = pages[index]!;
    const terms = [...onPage, ...absent];
    assert.deepEqual(namedTerms(terms, words).sort(), [...named].sort(), words);
    assert.deepEqual(partlyNamedTerms(terms, words).sort(), [...partly].sort(), words);
    full += named.length;
    part += partly.length;
    absentInPart += partly.filter((term) => absent.includes(term)).length;
  }
  assert.deepEqual({ answers: answers.length, full, part, absentInPart }, { answers: 59, full: 43, part: 32, absentInPart: 3 });
});

test("an answer about one page names next to nothing in part on the 14 others", () => {
  const wrong = answers.flatMap(([own, words]) =>
    pages.flatMap(({ onPage, absent }, index) => (index === own ? [] : partlyNamedTerms([...onPage, ...absent], words))),
  );
  assert.deepEqual(wrong.sort(), ["WSET Level 2", "silver service"]);
});

const said = (labels: string[], words: string) => {
  const terms = labels.map((label) => ({ id: label, label }));
  return { full: recalledTerms(words, terms), part: partlyNamed(words, terms) };
};

test("another spelling of the same words is the whole term", () => {
  const cases: [string, string][] = [
    ["Cash flow forecasting", "cashflow forecasts"],
    ["Cash flow forecasting", "a cash-flow forecast"],
    ["Rota planning", "rota plans"],
    ["Power BI", "powerbi"],
    ["Incident Reports", "incident reporting"],
  ];
  for (const [term, words] of cases) assert.deepEqual(said([term], words), { full: [term], part: [] }, words);
});

test("words that only look alike are not the same term", () => {
  const cases: [string, string][] = [
    ["Marketing Strategy", "a go-to-market strategy"],
    ["Management Accounts", "management accounting"],
    ["Software Engineer", "software engineering"],
    ["Training Manager", "train manager"],
    ["Care planning", "car plans"],
    ["Cash flow forecasting", "cash handling, weather forecasts"],
  ];
  for (const [term, words] of cases) assert.deepEqual(said([term], words), { full: [], part: [] }, words);
});

test("only a telling part counts, and only for one term", () => {
  const labels = [
    "Month-end close", "Xero", "Stakeholder management", "Data analysis", "Immediate Life Support",
    "Northgate College", "Northgate Foods", "Customer Service Experience",
  ];
  const cases: [string, string[]][] = [
    ["Something with month-end and Xero", ["Month-end close"]],
    ["life support", ["Immediate Life Support"]],
    ["basic life support", []],
    ["management, data, support, customer service", []],
    ["close to the end of the month", []],
    ["Northgate something", []],
    ["no month-end, didn't see life support", []],
    ["no Xero, data analysis or month-end", []],
    ["the month-end close", []],
    ["", []],
  ];
  for (const [words, part] of cases) assert.deepEqual(said(labels, words).part, part, words);
});

test("words of a term that belong to different things name nothing", () => {
  const cases: [string, string][] = [
    ["Personal Licence", "a personal statement and a driving licence, wine, silver"],
    ["First Aid", "first job was in aid work"],
    ["front of house", "the house was at the front"],
    ["Wound care", "a wound clinic and social care"],
  ];
  for (const [label, words] of cases) assert.deepEqual(said([label], words).full, [], words);
  assert.deepEqual(said(["wound care"], "care of wounds").full, ["wound care"]);
  assert.deepEqual(said(["Harbour Street Infirmary"], "the infirmary on harbour street").full, ["Harbour Street Infirmary"]);
});

test("a pair that shares a word names both terms", () => {
  const cases: [string[], string][] = [
    [["Accounts payable", "Accounts receivable"], "accounts payable and receivable"],
    [["Stock control", "Credit control"], "she did stock and credit control"],
    [["Google Ads", "Google Analytics"], "google ads and analytics"],
    [["Project management", "People management"], "project and people management"],
    [["Wound care", "Palliative care"], "wound and palliative care"],
    [["Bank reconciliation"], "bank and supplier reconciliations"],
    [["Wexcombe General Hospital"], "a hospital called Wexcombe General"],
    [["The Lantern Yard Hotel"], "some hotel called lantern yard"],
    [["Project management"], "management of several projects"],
  ];
  for (const [labels, words] of cases) assert.deepEqual(said(labels, words).full, labels, words);
});

test("a list of what was not there may word the later terms in another way", () => {
  assert.deepEqual(said(["Xero", "Rota planning"], "no Xero or rota plans").full, []);
  assert.deepEqual(said(["Xero", "Cash flow forecasting"], "neither Xero nor cashflow forecasts").full, []);
  assert.deepEqual(said(["Xero", "Rota planning"], "I saw rota plans but no Xero").full, ["Rota planning"]);
});
