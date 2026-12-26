import assert from "node:assert/strict";
import { test } from "node:test";
import { occupations } from "../../shared/lexicon.ts";
import {
  absentFrom,
  buildTest,
  candidateTerms,
  isName,
  matchTerms,
  namedTerms,
  oneOf,
  pickDecoys,
  termsFromText,
  withoutRepeats,
} from "../../shared/terms.ts";
import type { BuiltTest, TermToMatch } from "../../shared/terms.ts";
import { fixtures } from "./fixtures.ts";

type PassedTest = Extract<BuiltTest, { ok: true }>;

function passed(built: BuiltTest): PassedTest {
  if (built.ok) return built;
  throw new Error(`expected a test, got: ${built.error}`);
}

// A second, simpler reading of "the page says this", written without the code under test:
// the words of the label appear in a row, ignoring case, punctuation and a final s.
function plainWords(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9+#]+/)
    .filter((word) => word !== "")
    .map((word) => (word.length > 3 && word.endsWith("s") ? word.slice(0, -1) : word));
}

function saysInARow(page: string, label: string): boolean {
  const pageWords = plainWords(page);
  const labelWords = plainWords(label);
  if (labelWords.length === 0) return false;
  for (let start = 0; start + labelWords.length <= pageWords.length; start++) {
    if (labelWords.every((word, offset) => pageWords[start + offset] === word)) return true;
  }
  return false;
}

function checkTest(resume: string, role: string | null, built: PassedTest): void {
  assert.equal(built.roleOptions.length, 4);
  assert.equal(new Set(built.roleOptions.map((option) => option.toLowerCase())).size, 4);
  assert.ok(built.roleAnswer >= 0 && built.roleAnswer < 4);
  if (role !== null) {
    assert.equal(matchTerms([built.roleOptions[built.roleAnswer]!], role).length, 1);
  }

  const targets = built.terms.filter((term) => term.kind === "target");
  const decoys = built.terms.filter((term) => term.kind === "decoy");
  assert.ok(built.terms.length <= 12);
  assert.ok(targets.length >= 4 && targets.length <= 7, `targets: ${targets.length}`);
  assert.ok(decoys.length >= 3 && decoys.length <= 5, `decoys: ${decoys.length}`);
  assert.equal(new Set(built.terms.map((term) => term.label.toLowerCase())).size, built.terms.length);

  for (const term of built.terms) {
    const words = term.label.split(" ").length;
    assert.ok(words >= 1 && words <= 4, `label length: ${term.label}`);
    assert.ok(!/[<>\n]/.test(term.label));
  }
  for (const target of targets) {
    assert.ok(resume.includes(target.label), `target is not written on the page: ${target.label}`);
  }
  for (const decoy of decoys) {
    assert.deepEqual(matchTerms([decoy.label], resume), [], `decoy matches the page: ${decoy.label}`);
    assert.ok(!saysInARow(resume, decoy.label), `decoy is written on the page: ${decoy.label}`);
    assert.deepEqual(namedTerms([decoy.label], resume), [], `decoy is named on the page: ${decoy.label}`);
  }
  assert.deepEqual(matchTerms(built.missingTerms, resume), []);
}

test("termsFromText finds the terms of nine occupations", () => {
  assert.ok(fixtures.length >= 6);
  for (const fixture of fixtures) {
    const terms = termsFromText(fixture.resume);
    for (const expected of fixture.expectedTerms) {
      assert.ok(terms.includes(expected), `${fixture.occupation}: missing "${expected}" in ${terms.join(" | ")}`);
    }
  }
});

test("termsFromText returns short, distinct labels and skips the name at the top", () => {
  for (const fixture of fixtures) {
    const terms = termsFromText(fixture.resume);
    assert.equal(new Set(terms).size, terms.length);
    for (const term of terms) {
      assert.ok(term.split(" ").length <= 4, term);
      assert.ok(fixture.resume.includes(term), `not as written: ${term}`);
    }
    const name = fixture.resume.split("\n")[0]!;
    for (const part of name.split(" ")) {
      assert.ok(!terms.includes(part), `${fixture.occupation}: read the name as a term: ${part}`);
    }
  }
});

test("termsFromText reads employers and schools by pattern", () => {
  const terms = candidateTerms(
    [
      "Jo Marsh",
      "Barista at Blue Heron Coffee, 2020 - 2022",
      "Greenbank Logistics, Forklift Operator, 2018 - 2020",
      "Diploma in Hospitality Management, Royal College of Catering",
      "Certified Welding Inspector",
      "Uses QuickBooks and PlanGrid daily, seconded to the NHS",
      "Line Cook, Chicago, IL",
    ].join("\n"),
    "resume",
  );
  const byLabel = new Map(terms.map((term) => [term.label, term.category]));
  assert.equal(byLabel.get("Blue Heron Coffee"), "organisation");
  assert.equal(byLabel.get("Greenbank Logistics"), "organisation");
  assert.equal(byLabel.get("Royal College of Catering"), "organisation");
  assert.equal(byLabel.get("Diploma in Hospitality Management"), "degree");
  assert.equal(byLabel.get("Certified Welding Inspector"), "certificate");
  assert.equal(byLabel.get("QuickBooks"), "skill");
  assert.equal(byLabel.get("PlanGrid"), "name");
  assert.equal(byLabel.get("NHS"), "name");
  assert.equal(byLabel.get("Forklift Operator"), "title");
  assert.ok(!byLabel.has("Chicago"), "a city before a state code is not an employer");
});

test("matchTerms ignores case, plurals, hyphens and spelling", () => {
  const page = "Managed front-end builds, bank reconciliations and Health & Safety. Paediatric nursing. E-commerce.";
  assert.deepEqual(
    matchTerms(
      ["Frontend", "Front End", "Bank Reconciliation", "health and safety", "Pediatrics", "ecommerce", "Backend"],
      page,
    ),
    ["Frontend", "Front End", "Bank Reconciliation", "health and safety", "Pediatrics", "ecommerce"],
  );
});

test("matchTerms knows short forms in both directions", () => {
  assert.deepEqual(matchTerms(["Registered Nurse", "Kubernetes", "JavaScript"], "RN. K8s, JS"), [
    "Registered Nurse",
    "Kubernetes",
    "JavaScript",
  ]);
  assert.deepEqual(matchTerms(["RN", "AWS", "BSc", "PhD"], "registered nurse; Amazon Web Services; Bachelor of Science; Ph.D."), [
    "RN",
    "AWS",
    "BSc",
    "PhD",
  ]);
});

test("matchTerms matches whole words only", () => {
  assert.deepEqual(matchTerms(["Java", "SQL", "Art", "Excel"], "JavaScript, MySQL, department, excellent"), []);
  assert.deepEqual(matchTerms(["C++", "C#", ".NET", "Node.js"], "C++, C# and .NET; Node.js"), [
    "C++",
    "C#",
    ".NET",
    "Node.js",
  ]);
  assert.deepEqual(matchTerms(["Python SQL"], "Python, SQL"), [], "a comma ends a term");
});

test("matchTerms wants capitals on terms that are also ordinary words", () => {
  assert.deepEqual(matchTerms(["IT", "Excel", "Go", "R", "Word"], "it was time to go and excel, in a word. John R. Smith"), []);
  assert.deepEqual(matchTerms(["IT", "Excel", "Go", "R", "Word"], "IT support. Excel, Word, Go and R"), [
    "IT",
    "Excel",
    "Go",
    "R",
    "Word",
  ]);
  assert.deepEqual(matchTerms(["Go", "R", "BEd"], "Go-to-market plans, R&D, a 30-bed unit"), []);
});

test("matchTerms is safe on odd input", () => {
  assert.deepEqual(matchTerms(["constructor", "__proto__", "valueOf", "", "   ", "a".repeat(5000)], "constructor toString __proto__"), [
    "constructor",
    "__proto__",
  ]);
  assert.deepEqual(matchTerms(["Python"], ""), []);
  assert.deepEqual(termsFromText(""), []);
  assert.deepEqual(termsFromText("\u0000\u202e<script>alert(1)</script>"), []);
});

test("namedTerms joins two words that a transcript split with a comma", () => {
  const terms = ["Food Hygiene", "First Aid", "care planning"];
  // What AssemblyAI heard on 2026-12-22, see tests/data/partner-runs.json.
  assert.deepEqual(namedTerms(terms, "I saw first aid, food, hygiene and a personal license."), [
    "Food Hygiene",
    "First Aid",
  ]);
  for (const said of ["I saw food, hygiene", "There was food, hygiene", "I remember some food, hygiene."]) {
    assert.deepEqual(namedTerms(terms, said), ["Food Hygiene"], said);
  }
  assert.deepEqual(namedTerms(terms, "patient care, planning"), []);
  assert.deepEqual(namedTerms(terms, "I saw patient care, planning"), []);
  assert.deepEqual(namedTerms(terms, "no food, hygiene"), []);
});

test("a doubt about a term does not name it, and a guess does", () => {
  const terms = ["Excel", "Word processing"];
  for (const said of ["Not sure about Excel", "I forgot whether Excel was there", "I can't remember if Excel was on it"]) {
    assert.deepEqual(namedTerms(terms, said), [], said);
  }
  for (const said of ["Not sure, Excel", "Maybe Excel", "Not sure about the job but Excel", "Not sure if it helps, Excel"]) {
    assert.deepEqual(namedTerms(terms, said), ["Excel"], said);
  }
});

test("namedTerms accepts lower case and reordered words, but not half a term", () => {
  const targets = ["Epic", "Wound Care", "IT", "Staff Nurse", "Project Management"];
  assert.deepEqual(namedTerms(targets, "a nurse, epic, care of wounds, and it had management of projects"), [
    "Epic",
    "Wound Care",
    "Project Management",
  ]);
});

for (const fixture of fixtures) {
  test(`buildTest makes a fair test for ${fixture.occupation}`, () => {
    const posting = { title: fixture.role, terms: fixture.postingTerms };
    const built = passed(buildTest({ resumeText: fixture.resume, posting, roleTitle: fixture.role, seed: "s1" }));
    checkTest(fixture.resume, fixture.role, built);

    assert.deepEqual(built.missingTerms, fixture.notOnPage);
    const asked = built.terms.filter((term) => term.asked);
    const askedTargets = asked.filter((term) => term.kind === "target");
    const askedDecoys = asked.filter((term) => term.kind === "decoy");
    assert.equal(askedTargets.length, fixture.onPage.length, "every asked term on the page is a target");
    assert.deepEqual(
      built.terms.slice(0, askedTargets.length).map((term) => term.asked),
      askedTargets.map(() => true),
      "asked targets come first",
    );
    const absent = fixture.notOnPage.map((term) => term.toLowerCase());
    for (const decoy of askedDecoys) assert.ok(absent.includes(decoy.label.toLowerCase()), decoy.label);
    const firstDecoy = built.terms.findIndex((term) => term.kind === "decoy");
    assert.ok(built.terms.slice(firstDecoy).every((term) => term.kind === "decoy"), "targets, then decoys");
    assert.ok(built.terms.slice(firstDecoy, firstDecoy + askedDecoys.length).every((term) => term.asked), "asked decoys come first");

    const field = occupations.find((occupation) => occupation.id === fixture.occupation)!;
    const names = field.titles.flat();
    for (const option of built.roleOptions) {
      if (option === built.roleOptions[built.roleAnswer]) continue;
      assert.ok(
        names.some((name) => option.endsWith(name)),
        `role option is not from the same line of work: ${option}`,
      );
      assert.deepEqual(matchTerms([option], fixture.resume), [], `role option is on the page: ${option}`);
    }
  });
}

test("buildTest is the same for the same seed and differs across seeds", () => {
  const fixture = fixtures[0]!;
  const input = { resumeText: fixture.resume, posting: null, roleTitle: fixture.role };
  const first = buildTest({ ...input, seed: "alpha" });
  assert.deepEqual(buildTest({ ...input, seed: "alpha" }), first);
  const variants = new Set<string>();
  for (let seed = 0; seed < 12; seed++) variants.add(JSON.stringify(buildTest({ ...input, seed })));
  assert.ok(variants.size > 6, `only ${variants.size} different tests from 12 seeds`);
});

test("a new version of the same page gets the same test, whatever the seed", () => {
  const sorted = (built: PassedTest) => ({
    roles: [...built.roleOptions].sort(),
    terms: built.terms.map((term) => `${term.kind} ${term.label} ${term.asked}`).sort(),
  });
  for (const { resume, role, postingTerms } of fixtures) {
    const input = { resumeText: resume, posting: { title: role, terms: postingTerms }, roleTitle: role };
    const earlier = passed(buildTest({ ...input, seed: "first" }));
    // The app hands over the right answer of the version before as the job title.
    const roleTitle = earlier.roleOptions[earlier.roleAnswer]!;
    const next = passed(buildTest({ ...input, roleTitle, seed: "second", earlier }));
    checkTest(resume, role, next);
    assert.deepEqual(sorted(next), sorted(earlier));
  }
});

test("an absent term that was added to the page is tested in the new version", () => {
  let added = 0;
  for (const { resume, role, postingTerms } of fixtures) {
    const input = { posting: { title: role, terms: postingTerms }, roleTitle: role, seed: 1 };
    const earlier = passed(buildTest({ ...input, resumeText: resume }));
    assert.equal(earlier.terms.filter((term) => term.kind === "target").length, 7, "no place is free");
    const absent = earlier.terms.filter((term) => term.kind === "decoy").map((term) => term.label);
    for (const label of new Set([...absent, ...earlier.missingTerms])) {
      const next = passed(buildTest({ ...input, resumeText: `${resume}\n\nSKILLS\n${label}`, earlier }));
      const targets = next.terms.filter((term) => term.kind === "target").map((term) => term.label);
      assert.ok(targets.includes(label), `${role}: ${label} is not among ${targets.join(", ")}`);
      const kept = earlier.terms.filter((term) => term.kind === "target" && targets.includes(term.label));
      assert.ok(kept.length >= 5, `${role} with ${label}: only ${kept.length} terms are the same`);
      added += 1;
    }
  }
  assert.ok(added > 40, `${added} terms added`);
});

test("a term that now wraps over two lines is still tested in the new version", () => {
  const { resume, role, postingTerms } = fixtures[0]!;
  const input = { posting: { title: role, terms: postingTerms }, roleTitle: role, seed: 1 };
  const earlier = passed(buildTest({ ...input, resumeText: resume }));
  const labels = (built: PassedTest) => built.terms.map((term) => term.label.toLowerCase()).sort();
  assert.ok(labels(earlier).includes("wound care"));
  const wrapped = resume.replace("wound care", "wound\ncare");
  assert.deepEqual(labels(passed(buildTest({ ...input, resumeText: wrapped, earlier }))), labels(earlier));

  // A line break does not make a denial a claim.
  const denied = resume.replace("wound care", "no wound\ncare");
  assert.ok(!labels(passed(buildTest({ ...input, resumeText: denied, earlier }))).includes("wound care"));
});

test("a new version keeps what is still true of the page", () => {
  const { resume, role, postingTerms } = fixtures[0]!;
  const input = { posting: { title: role, terms: postingTerms }, roleTitle: role, seed: 1 };
  const earlier = passed(buildTest({ ...input, resumeText: resume }));
  assert.ok(earlier.terms.some((term) => term.label === "Epic" && term.kind === "target"));
  assert.ok(earlier.terms.some((term) => term.label === "Cerner" && term.kind === "decoy"));

  const resumeText = resume.replace("charting in Epic", "charting in Cerner");
  const next = passed(buildTest({ ...input, resumeText, earlier }));
  checkTest(resumeText, role, next);
  assert.ok(next.terms.some((term) => term.label === "Cerner" && term.kind === "target"));
  assert.ok(!next.terms.some((term) => term.label === "Epic" && term.kind === "target"));
  const kept = earlier.terms.filter((term) => term.label !== "Epic" && term.label !== "Cerner");
  for (const term of kept) assert.ok(next.terms.some((other) => other.label === term.label), term.label);
});

test("buildTest works without a posting and reads the role from the posting title", () => {
  const fixture = fixtures[6]!;
  const withoutPosting = passed(
    buildTest({ resumeText: fixture.resume, posting: null, roleTitle: "senior software engineer", seed: 1 }),
  );
  checkTest(fixture.resume, null, withoutPosting);
  assert.equal(withoutPosting.roleOptions[withoutPosting.roleAnswer], "Senior Software Engineer");
  assert.ok(withoutPosting.roleOptions.every((option) => option.startsWith("Senior ")));
  assert.ok(withoutPosting.terms.every((term) => !term.asked));
  assert.deepEqual(withoutPosting.missingTerms, []);

  const fromPostingTitle = passed(
    buildTest({
      resumeText: fixture.resume,
      posting: { title: "Backend Engineer (Remote, UK) - Payments", terms: [] },
      roleTitle: null,
      seed: 1,
    }),
  );
  assert.equal(fromPostingTitle.roleOptions[fromPostingTitle.roleAnswer], "Backend Engineer");
});

test("buildTest places a title it does not know by the rest of the page", () => {
  const fixture = fixtures[4]!;
  const built = passed(
    buildTest({ resumeText: fixture.resume, posting: null, roleTitle: "Ledger Wrangler", seed: 3 }),
  );
  checkTest(fixture.resume, "Ledger Wrangler", built);
  const finance = occupations.find((occupation) => occupation.id === "finance")!.titles.flat();
  const others = built.roleOptions.filter((_, index) => index !== built.roleAnswer);
  assert.ok(others.every((option) => finance.includes(option)));
});

test("buildTest keeps role options apart from the true role", () => {
  const nurse = fixtures[0]!;
  for (let seed = 0; seed < 30; seed++) {
    const built = passed(buildTest({ resumeText: nurse.resume, posting: null, roleTitle: "Nurse", seed }));
    const others = built.roleOptions.filter((_, index) => index !== built.roleAnswer);
    for (const option of others) {
      assert.ok(!/nurse/i.test(option), `"${option}" is too close to "Nurse"`);
      assert.ok(!/healthcare assistant/i.test(option), "a job on the page is not offered as a wrong answer");
    }
  }
});

test("buildTest fails in plain words on a sparse page", () => {
  const cases = [
    { resumeText: "", roleTitle: "Cashier" },
    { resumeText: "   \n\n  ", roleTitle: "Cashier" },
    { resumeText: "Sam Poole\nHard worker. Available now.\nCashier", roleTitle: "Cashier" },
    { resumeText: fixtures[1]!.resume, roleTitle: "" },
    { resumeText: "lorem ipsum dolor sit amet ".repeat(200), roleTitle: "Zzyzx" },
  ];
  for (const input of cases) {
    const built = buildTest({ ...input, posting: null, seed: "x" });
    assert.equal(built.ok, false);
    if (!built.ok) {
      assert.match(built.error, /^[A-Z][^!]+\.$/);
      assert.ok(built.error.length < 160);
    }
  }
});

test("buildTest survives hostile input", () => {
  const hostile = [
    "<script>alert(1)</script> ".repeat(500),
    "constructor __proto__ toString valueOf hasOwnProperty ".repeat(200),
    "A".repeat(200_000),
    "Nurse ".repeat(50_000),
    "\u202e\u0000\ud83d\ude00 ".repeat(1000),
    "Python, ".repeat(20_000),
    "-".repeat(100_000),
    "& ".repeat(50_000),
  ];
  const posting = { title: "<b>Nurse</b>", terms: ["<img src=x>", "a".repeat(10_000), "Python", "\u0000"] };
  for (const text of hostile) {
    const started = performance.now();
    const labels = [...termsFromText(text), ...matchTerms(["Nurse", "Python", "constructor"], text)];
    const built = buildTest({ resumeText: text.slice(0, 39_000), posting, roleTitle: null, seed: "h" });
    assert.ok(performance.now() - started < 5000, "took too long");
    if (built.ok) labels.push(...built.roleOptions, ...built.terms.map((term) => term.label));
    for (const label of labels) assert.ok(!/[<>\u0000]/.test(label), label);

    const whole = buildTest({ resumeText: text, posting, roleTitle: null, seed: "h" });
    if (text.length > 40_000) assert.deepEqual(whole, { ok: false, error: "This page holds too much text to test. Use a single page." });
  }
});

const names: TermToMatch[] = Array.from({ length: 5 }, (_, index) => ({ label: `Tool ${index}`, category: "name" }));

test("pickDecoys offers nothing for a page too long to read in full", () => {
  const pageText = `${"word ".repeat(9_000)} Upselling`;
  const input = { missingTerms: ["Upselling"], targets: names, occupation: "retail", avoid: [], count: 5, seed: 1 };
  assert.deepEqual(pickDecoys({ ...input, pageText }), []);
  assert.equal(pickDecoys({ ...input, pageText: "Cash handling" }).length, 5);
});

test("pickDecoys never returns a term the page says or nearly says", () => {
  const page = "Stock control and stocktaking. Cash-handling. Customer services desk. Uses Shopify.";
  const decoys = pickDecoys({
    pageText: page,
    missingTerms: ["Stock Control", "Cash Handling", "Customer Service", "Shopify", "Upselling", "Stock", "Magento"],
    targets: Array(8).fill(names).flat(),
    occupation: "retail",
    avoid: ["Cashier", "Store Manager"],
    count: 40,
    seed: 7,
  });
  const labels = decoys.map((decoy) => decoy.label);
  assert.equal(labels[0], "Magento");
  for (const blocked of ["Stock Control", "Cash Handling", "Customer Service", "Shopify", "Stock", "Upselling"]) {
    assert.ok(!labels.includes(blocked), blocked);
  }
  assert.ok(decoys.filter((decoy) => decoy.asked).every((decoy) => decoy.label === "Magento"));
  assert.ok(labels.length > 10 && labels.every(isName));
});

test("a name is a product, a standard, a certificate or a language", () => {
  const names = ["Power BI", "NCLEX", "SAP", "Spanish", "HACCP", "MarketMan", "OESC", "5S", "ACCA", "Epic", "dbt"];
  for (const term of names) assert.ok(isName(term), term);
  const others = [
    "leadership", "rota", "year-end", "code review", "analytical skills", "people's homes", "CRM", "KPIs", "English",
    "High school diploma", "associate degree", "Driving licence", "Forklift licence", "Level 2 Teaching Assistant",
  ];
  for (const term of others) assert.ok(!isName(term), term);
});

test("a name stays out beside its family, its full form, or a denial", () => {
  const cases: [string, string[]][] = [
    ["Reports in GA4", ["Google Analytics", "Looker Studio"]],
    ["Used Excel daily", ["Word", "Google Sheets", "Microsoft Office"]],
    ["Forklift: no", ["Forklift Licence"]],
    ["No SAP yet", ["SAP", "SAP EWM"]],
    ["Fundamental Payroll Certification", ["FPC"]],
    ["knows mysql", ["SQL"]],
    ["ACLS", ["Basic Life Support"]],
    ["Shared notes in Google Docs", ["Google Ads"]],
  ];
  for (const [page, terms] of cases) {
    for (const term of terms) assert.ok(!absentFrom(page)(term), `${term} beside "${page}"`);
  }
  for (const [page, term] of [["Busy shop floor", "Shopify"], ["Then opened the tables", "OpenTable"]] as const) {
    assert.ok(absentFrom(page)(term), `${term} beside "${page}"`);
  }
});

test("a term the page says in other words is not a decoy", () => {
  const cases: [string, string[]][] = [
    ["Moved the codebase to TS", ["TypeScript"]],
    ["Built REST endpoints for billing", ["RESTful API", "REST APIs"]],
    ["Electronic charting in Epic", ["EMR", "Electronic Health Records"]],
    ["Wound dressing and drain care", ["Wound care"]],
    ["Led a team of five", ["People management", "Team leadership"]],
    ["Ran A/B tests on the checkout", ["Experimentation"]],
    ["Google Ads and Meta", ["Paid social", "PPC"]],
    ["Staff nurse, ICU", ["Critical care", "Nursing"]],
    ["Ran email campaigns", ["Email marketing"]],
    ["Hired twelve engineers", ["Recruitment", "Interviewing"]],
    ["Fixed boilers and radiators", ["Boiler repairs", "Central heating"]],
    ["Balanced the till each night", ["Cash handling", "Cashing up"]],
    ["Chased overdue invoices", ["Credit control", "Accounts receivable"]],
    ["Drew house extensions in Revit", ["CAD", "BIM"]],
    ["Drafted contracts for a law firm", ["Contract drafting", "Legal drafting"]],
    ["Cooked for ninety covers", ["Food preparation"]],
    ["Patrolled the site and watched the cameras", ["Security patrols", "CCTV"]],
    ["Planned routes for eight vans", ["Route planning"]],
    ["Cut and coloured hair", ["Hair cutting", "Hair colouring"]],
    ["Milked 200 cows", ["Milking", "Livestock"]],
    ["Coached two\njunior analysts", ["Mentoring"]],
    ["Teaching Assistant", ["Level 2 Teaching Assistant"]],
  ];
  for (const [page, terms] of cases) {
    for (const term of terms) assert.ok(!absentFrom(page)(term), `${term} beside "${page}"`);
  }
});

test("a name the page only comes near to is still a decoy", () => {
  const cases: [string, string[]][] = [
    ["Kept electronic health records", ["Epic", "Cerner"]],
    ["React developer. Polish (native)", ["GraphQL", "Angular"]],
    ["Lean workshops", ["Six Sigma"]],
    ["Food hygiene rating of 5", ["HACCP"]],
    ["Excel", ["Power BI"]],
  ];
  for (const [page, terms] of cases) {
    for (const term of terms) assert.ok(absentFrom(page)(term), `${term} beside "${page}"`);
  }
});

test("missingTerms leaves out what the page suggests and keeps what it lacks", () => {
  const nurse = fixtures[0]!;
  const missing = (resumeText: string, terms: string[]): string[] =>
    passed(buildTest({ resumeText, posting: { title: nurse.role, terms }, roleTitle: null, seed: 1 })).missingTerms;
  const resume = `${nurse.resume}\n\nLast year: ICU, led a team of five`;
  assert.deepEqual(
    missing(resume, ["Critical care", "People management", "EMR", "Cerner", "Oncology"]),
    ["Cerner", "Oncology"],
  );
});

test("extras are on the page and overlap nothing that is tested", () => {
  for (const fixture of fixtures) {
    const posting = { title: fixture.role, terms: fixture.postingTerms };
    const built = passed(buildTest({ resumeText: fixture.resume, posting, roleTitle: null, seed: 4 }));
    assert.ok(built.extras.length > 0 && built.extras.length <= 12, fixture.occupation);
    const tested = [...built.terms.map((term) => term.label), ...built.roleOptions];
    const labels = built.extras.map((extra) => extra.label);
    labels.forEach((extra, index) => {
      assert.ok(fixture.resume.includes(extra), `not on the page: ${extra}`);
      for (const other of [...tested, ...labels.slice(0, index)]) {
        assert.ok(!saysInARow(other, extra) && !saysInARow(extra, other), `${extra} / ${other}`);
      }
    });
  }
});

test("extras begin with what the posting asks for", () => {
  const fixture = fixtures[6]!;
  const asked = ["Python", "AWS", "React", "Node.js", "Redis", "Docker", "Java", "Unit Testing", "CI/CD"];
  const posting = { title: fixture.role, terms: asked };
  const built = passed(buildTest({ resumeText: fixture.resume, posting, roleTitle: null, seed: 1 }));
  assert.deepEqual(built.extras.slice(0, 2), [
    { label: "unit testing", asked: true },
    { label: "CI/CD", asked: true },
  ]);
  assert.ok(built.extras.slice(2).every((extra) => !extra.asked));
});

// Small generator for the invariant test below. Mulberry32, seeded per case.
function generator(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

function generatedCase(index: number): {
  resumeText: string;
  posting: { title: string; terms: string[] };
  roleTitle: string | null;
} {
  const random = generator(index + 1);
  const pick = <Item>(items: readonly Item[]): Item => items[Math.floor(random() * items.length)]!;
  const sample = <Item>(items: readonly Item[], count: number): Item[] =>
    [...items].sort(() => random() - 0.5).slice(0, count);

  const field = occupations[index % occupations.length]!;
  const otherField = pick(occupations);
  const title = pick(pick(field.titles));
  const earlierTitle = pick(pick(field.titles));
  const pageSkills = sample([...field.skills, ...field.names], 5 + Math.floor(random() * 9));
  const pageCertificates = sample(field.certificates, Math.floor(random() * 3));
  const strayTerms = sample([...otherField.skills, ...otherField.names], Math.floor(random() * 3));
  const written = (term: string): string => {
    const style = Math.floor(random() * 5);
    if (style === 0) return term.toLowerCase();
    if (style === 1) return term.toUpperCase();
    if (style === 2) return term.replace(" ", "-");
    return term;
  };
  const employer = pick(["Harrow & Finch Ltd", "Brindle Group", "Castle Wharf Hospital", "Larkfield College"]);
  const skillLines =
    index % 3 === 0
      ? pageSkills.map((term) => `- ${written(term)}`).join("\n")
      : pageSkills.map(written).join(index % 3 === 1 ? ", " : " | ");
  const resumeText = [
    pick(["Robin Hale", "ALEX MORGAN", "Priya Nair"]),
    "robin@example.com",
    "",
    `${title}, ${employer}, 2019 - 2024`,
    skillLines,
    strayTerms.map(written).join("; "),
    "",
    `${earlierTitle} at ${pick(["Fennel Street Bakery", "Orchard Row Clinic", "Tannery Works"])}`,
    "",
    pageCertificates.join(", "),
    pick(["BSc Biology", "High School Diploma", "BA English Literature", ""]),
  ].join("\n");

  const posting = {
    title: `${title} - ${pick(["Nights", "Leeds", "Full Time"])}`,
    terms: [
      ...sample(pageSkills, Math.floor(random() * 5)),
      ...sample([...field.skills, ...field.names, ...field.certificates, ...otherField.skills], Math.floor(random() * 9)),
    ],
  };
  const roleTitle = pick([title, title.toLowerCase(), `Senior ${title}`, pick(pick(field.titles)), null]);
  return { resumeText, posting, roleTitle };
}

test("no decoy is on the page, over 400 generated resumes and postings", () => {
  let built = 0;
  for (let index = 0; index < 400; index++) {
    const input = generatedCase(index);
    const result = buildTest({ ...input, seed: index });
    if (!result.ok) continue;
    built++;
    checkTest(input.resumeText, null, result);
    assert.deepEqual(buildTest({ ...input, seed: index }), result, "same seed, same test");
  }
  assert.ok(built >= 360, `only ${built} of 400 generated cases produced a test`);
});

test("names with odd spelling are read as one term", () => {
  const names = [
    "PCI DSS", "gRPC", "CI/CD", "C#", "F#", "C++", ".NET", ".NET Core", "ASP.NET Core", "VB.NET", "Node.js",
    "D3.js", "jQuery", "T-SQL", "PL/SQL", "NoSQL", "Objective-C", "OAuth 2.0", "macOS", "HTML5", "CSS3",
    "A&E", "P&L", "R&D", "M&A", "F&B", "L&D", "FP&A", "GD&T", "SAP S/4HANA", "SAP FICO", "TCP/IP", "A/B testing",
    "NVQ Level 3", "AAT Level 4", "Level 3 Diploma", "Key Stage 2", "Level 2 Food Hygiene", "HGV Class 1",
    "Class 1 HGV", "C+E licence", "City & Guilds", "CompTIA A+", "18th Edition", "Part P", "BS 7671",
    "ISO 27001", "ISO 13485", "IEC 62304", "SOC 2", "WCAG 2.1", "Office 365", "Dynamics 365", "GA4", "Amazon S3",
    "Azure DevOps", "B2B", "AI", "5S",
  ];
  for (const name of names) {
    const inSentence = candidateTerms(`Good knowledge of ${name} and more is needed`, "posting");
    assert.deepEqual(inSentence.map((term) => term.label), [name]);
    const inList = candidateTerms(`Tools: Xero, ${name}, Trello`, "posting");
    assert.deepEqual(inList.map((term) => term.label), ["Xero", name, "Trello"]);
    assert.deepEqual(matchTerms([name], `Worked with ${name}, daily.`), [name]);
  }
  assert.deepEqual(matchTerms(["A&E", "AI", "BS 7671"], "a and e, ai, BS Physics 2019"), []);
  assert.deepEqual(
    candidateTerms("BS 2019, NVQ Level 3 Diploma, PCI DSS Level 1", "posting").map((term) => term.label),
    ["BS", "NVQ Level 3", "PCI DSS"],
  );
});

test("a line break inside a term reads as a space", () => {
  const page = "I do the rota\nplanning and fault-\nfinding, front\nend work, and sold front of\n  house tickets";
  assert.deepEqual(
    matchTerms(["Rota Planning", "Fault Finding", "Frontend", "Front of House", "Python"], page),
    ["Rota Planning", "Fault Finding", "Frontend", "Front of House"],
  );
  assert.deepEqual(matchTerms(["Rota Planning"], "rota\n\nplanning"), [], "a blank line ends a term");
  assert.deepEqual(matchTerms(["Rota Planning"], "- rota\n- planning"), [], "a bullet starts a new term");
  assert.deepEqual(matchTerms(["Rota Planning"], "rota,\nplanning"), []);
  assert.deepEqual(namedTerms(["SQL Server"], "sql\nserver"), ["SQL Server"]);
});

test("a term broken over two lines is neither missing nor a decoy", () => {
  const fixture = fixtures[1]!;
  const resumeText = `${fixture.resume}\nI also did some loss\nprevention`;
  const posting = { title: fixture.role, terms: ["Loss Prevention", "Upselling"] };
  const built = passed(buildTest({ resumeText, posting, roleTitle: null, seed: 5 }));
  checkTest(resumeText, fixture.role, built);
  assert.deepEqual(built.missingTerms, ["Upselling"]);
  assert.ok(!built.terms.some((term) => term.label === "Loss Prevention"));
});

test("half of a term broken over two lines is not a target", () => {
  const fixture = fixtures[6]!;
  const input = { posting: null, roleTitle: "Backend Developer", seed: 1 };
  const labels = (resumeText: string): string[] =>
    passed(buildTest({ ...input, resumeText })).terms.map((term) => term.label);
  const top = "Ada Lind\n\nCertified Kubernetes\nAdministrator, 2022\nPython, Redis, Kafka, Docker";
  assert.ok(!labels(top).includes("Administrator"));
  assert.ok(labels(`${top}\n\nAdministrator, Lumen Labs`).includes("Administrator"));
  assert.ok(labels(fixture.resume).includes("Software Engineer"));
});

test("a persona is not personas, and a team that works is not teamwork", () => {
  assert.deepEqual(termsFromText("A warm and friendly persona. This is how the team works"), []);
  assert.deepEqual(termsFromText("Built personas for the app; good team work"), ["personas", "team work"]);
});

test("a certificate whose name is too long for a label is not cut short", () => {
  const terms = termsFromText("Holds a Certificate in Marine Engine Repair and a Diploma in Boat Building");
  assert.deepEqual(terms, ["Engine Repair", "Diploma in Boat Building"]);
  assert.deepEqual(termsFromText("Holds a Diploma in Boats and Rigging"), []);
});

test("withoutRepeats drops what a longer term already says, but keeps tools", () => {
  assert.deepEqual(
    withoutRepeats(["reporting", "financial reporting", "SQL", "SQL Server", "AI", "Generative AI", "Xero"]),
    ["financial reporting", "SQL", "SQL Server", "Generative AI", "Xero"],
  );
});

test("oneOf knows a term under any of its names", () => {
  const isListed = oneOf(["Time Management", "KPIs"]);
  assert.ok(isListed("time-management skills"));
  assert.ok(isListed("Key Performance Indicators"));
  assert.ok(!isListed("Management"));
});

test("a decoy never differs from the page by a number alone", () => {
  const input = { targets: Array(12).fill(names).flat(), occupation: "care", avoid: [], count: 60, seed: 2 };
  const decoys = pickDecoys({ ...input, pageText: "NVQ Level 3", missingTerms: ["NVQ Level 2", "Makaton"] });
  const labels = decoys.map((decoy) => decoy.label);
  assert.ok(labels.includes("Makaton"));
  assert.ok(!labels.includes("NVQ Level 2"));
});

// What one resume line adds to a page that already has enough to test.
function labelsWith(line: string, terms: string[] = [], header = false): string[] {
  const { resume, role } = fixtures[4]!;
  const resumeText = header ? resume.replace("mei.tanaka@example.com", line) : `${resume}\n\n${line}`;
  const built = passed(buildTest({ resumeText, posting: { title: role, terms }, roleTitle: null, seed: 1 }));
  const onPage = built.terms.filter((term) => term.kind === "target");
  return [...onPage, ...built.extras].map((term) => term.label);
}

test("a term the page denies is no target and no extra", () => {
  assert.ok(labelsWith("Two years of heat pump work", ["heat pump"]).includes("heat pump"));
  for (const line of ["Not done any heat pump work yet", "Not done any\nheat pump work yet", "Heat pump: no"]) {
    const labels = labelsWith(line, ["heat pump"]).map((label) => label.toLowerCase());
    assert.ok(!labels.includes("heat pump"), line);
  }
});

test("praise that says no or without denies nothing", () => {
  const lines: [string, string][] = [
    ["Migrated 40 services with no downtime using Kubernetes and Terraform", "Kubernetes"],
    ["Closed month end without errors in Xero", "Xero"],
    ["Handled 40 accounts without errors using Salesforce", "Salesforce"],
  ];
  for (const [line, term] of lines) assert.ok(labelsWith(line, [term]).includes(term), line);
  assert.ok(!labelsWith("No experience with Kubernetes", ["Kubernetes"]).includes("Kubernetes"));
});

test("two capitals inside a longer name are no state code", () => {
  for (const term of ["Power BI", "Adobe XD"]) {
    const labels = passed(
      buildTest({
        resumeText: `Ines Marlow\nAnalyst | ${term}, SQL, Excel\n\nData Analyst, Harbour Foods\nBuilt dashboards in Tableau and Python`,
        posting: { title: "Data Analyst", terms: [term, "Snowflake"] },
        roleTitle: null,
        seed: 1,
      }),
    ).terms.map(({ label }) => label);
    assert.ok(labels.includes(term), labels.join(", "));
  }
});

test("the verb go is not the language", () => {
  assert.deepEqual(matchTerms(["Go"], "Go through the wording with the claimant"), []);
  assert.deepEqual(matchTerms(["Go"], "Services in Go and Python"), ["Go"]);
});

test("a decoy does not come from the other country", () => {
  const decoysFor = (pageText: string): string[] =>
    Array.from({ length: 30 }, (_, seed) =>
      pickDecoys({ pageText, missingTerms: [], targets: names, occupation: "healthcare", avoid: [], count: 5, seed }),
    ).flatMap((decoys) => decoys.map(({ label }) => label));
  const british = decoysFor("Staff Nurse, Leeds. NMC Registration. IV therapy.");
  assert.ok(!british.includes("NCLEX") && !british.includes("CCRN"));
  const american = decoysFor("Registered Nurse, Dayton, OH. NCLEX passed 2019.");
  assert.ok(!american.includes("GDC Registration") && !american.includes("SystmOne"));
});

test("a language that was only studied is no language skill", () => {
  assert.ok(labelsWith("Languages: English, Welsh", ["English"]).includes("English"));
  for (const line of ["BA English and History", "Learning English at evening class", "GCSEs in Maths and English"]) {
    assert.ok(!labelsWith(line, ["English"]).includes("English"), line);
  }
});

test("contact lines, time zones, money and states give no terms", () => {
  const header = "github.com/mei | GitLab: mei | Montr\u00e9al QC | Sydney NSW | CET";
  const labels = labelsWith(header, ["GitHub"], true);
  for (const label of ["GitHub", "github", "GitLab", "QC", "NSW", "CET"]) assert.ok(!labels.includes(label), label);
  assert.ok(!labelsWith("Budget of CHF 200,000 and INR 3m").some((label) => /CHF|INR/.test(label)));
});

test("no two targets or extras are the same thing", () => {
  const labels = labelsWith("FPC, the Fundamental Payroll Certification. Cook. Cooking. Recruiter, recruitment", [
    "FPC", "Fundamental Payroll Certification", "Cooking", "Recruitment",
  ]);
  for (const pair of [/^(?:FPC|Fundamental.*)$/, /^cook/i, /^recruit/i]) {
    assert.ok(labels.filter((label) => pair.test(label)).length <= 1, labels.join(", "));
  }
});

test("employers are read whole", () => {
  const labels = labelsWith("Bookkeeper, St. Brendan's Hospital, 2015 - 2017\nZentrova Labs, Bengaluru: Accounts Clerk");
  assert.ok(labels.includes("St. Brendan's Hospital"), labels.join(", "));
  assert.ok(!labels.includes("Bengaluru"));
});

test("vague words are no extras", () => {
  const labels = labelsWith("Reporting, scheduling, filing, dashboards, teamwork, leadership, Power Query");
  assert.ok(labels.includes("Power Query"));
  for (const label of ["Reporting", "scheduling", "filing", "dashboards", "teamwork", "leadership"]) {
    assert.ok(!labels.includes(label), label);
  }
});

test("six years spent somewhere is not a budget", () => {
  const { resume, role } = fixtures[4]!;
  const resumeText = `${resume}\n\nMei has spent six years in accounts`;
  const posting = { title: role, terms: ["Budgeting"] };
  assert.deepEqual(passed(buildTest({ resumeText, posting, roleTitle: null, seed: 1 })).missingTerms, ["Budgeting"]);
});

// What a posting's terms become on a page that already has enough to test.
function effectOf(line: string, terms: string[]): { missing: string[]; close: string[]; unjudged: string[] } {
  const { resume, role } = fixtures[0]!;
  const page = resume.replaceAll("BSc", "Course");
  const posting = { title: role, terms };
  const built = passed(buildTest({ resumeText: `${page}\n\n${line}`, posting, roleTitle: null, seed: 1 }));
  return { missing: built.missingTerms, close: built.closeTerms, unjudged: built.unjudgedDegrees };
}

test("a page that names a degree is not told that it lacks one, nor that the two are close", () => {
  for (const [line, asked] of [
    ["BSc Mathematics", "Degree in Mathematics"],
    ["BSc (Hons) Mathematics", "Degree in Mathematics"],
    ["BSc in Mathematics", "Degree in Mathematics"],
    ["BSc Economics", "Degree in Economics"],
    ["B.A. Economics", "Degree in Economics"],
    ["MA History", "Degree in History"],
    ["Bachelor of Science in Computer Science", "Degree in Computer Science"],
    ["BACHELOR OF LAWS", "Degree in Law"],
    ["Master's in Physics", "Degree in Physics"],
    ["First class honours degree, Physics", "Degree in Physics"],
    ["History, 2:1 degree", "Degree in History"],
    ["University of Leeds, MA in History", "Degree in History"],
    ["2014 MA History", "Degree in History"],
    ["BA (Hons) Interior Architecture, 2:1", "Degree in Interior Design"],
    // We do not judge whether one subject stands for another.
    ["BA History", "Degree in Mathematics"],
    ["I have a BA in History", "Degree in History"],
    ["History (BA), University of Leeds", "Degree in History"],
    ["University of Edinburgh, MA (Hons) History", "Degree in History"],
  ] as const) {
    assert.deepEqual(effectOf(line, [asked]), { missing: [], close: [], unjudged: [asked] }, `${line} / ${asked}`);
  }
});

test("a degree is known by its letters, with or without dots", () => {
  for (const line of [
    "B.S. in Mathematics", "B.S. Mathematics, Ohio State", "B.S., Mathematics", "M.S. in Mathematics",
    "MS in Mathematics", "MS Mathematics", "MS, Computer Science", "Bsc Mathematics", "Msc Mathematics",
    "B.Eng. Mathematics", "B.Ed. Mathematics", "B.Tech Mathematics", "BArch", "BDes", "MMath", "MPhys", "MChem",
    "DPhil Mathematics", "M.B.A.", "Doctor of Philosophy, Leeds",
  ]) {
    assert.deepEqual(effectOf(line, ["Degree in Mathematics"]).missing, [], line);
  }
});

test("a page that shows no degree still lacks the one a posting asks for", () => {
  for (const line of [
    "", "No degree", "A levels: Mathematics", "High School Diploma", "Certified Scrum Master",
    "Worked in Boston, MA", "Sales Associate, Boston, MA Jan 2019", "Third-degree burns", "360-degree feedback", "Ovens at 200 degrees", "A high degree of care", "BS 7671",
    "Boston, MA (Remote)", "Salem, MA (2019)", "Quincy MA (remote)", "Boston, MA in 2019", "Jackson, MS 39201",
    "Jackson, MS in 2019", "MS Office", "MS Word, MS Project", "Supports people with MS in the community",
    "Cabin Crew, British Airways (BA)", "Business Analyst (BA)", "Worked as a BA for a bank",
  ]) {
    assert.deepEqual(effectOf(line, ["Degree in Mathematics"]).missing, ["Degree in Mathematics"], line);
  }
  assert.deepEqual(effectOf("BSc Mathematics", ["Diploma in Welding"]).missing, ["Diploma in Welding"]);
});

test("closeTerms names what the page says in other words, and nothing it says, denies or lacks", () => {
  const terms = ["Critical care", "People management", "Oncology", "Loss prevention", "Heat pump"];
  const line = "Last year: ICU, led a team of five and did some loss\nprevention. No heat pump work";
  assert.deepEqual(effectOf(line, terms), {
    missing: ["Oncology"],
    close: ["Critical care", "People management"],
    unjudged: [],
  });
});

test("PGCE and its full name are one award", () => {
  const { resume, role } = fixtures[0]!;
  for (const [said, asked] of [
    ["Postgraduate Certificate in Education", "PGCE"],
    ["PGCE", "Postgraduate Certificate in Education"],
  ] as const) {
    const posting = { title: role, terms: [asked] };
    const built = passed(buildTest({ resumeText: `${resume}\n\n${said}`, posting, roleTitle: null, seed: 1 }));
    assert.deepEqual(built.missingTerms, []);
    assert.deepEqual(built.terms.filter(({ label }) => label === said || label === asked).map(({ kind }) => kind), ["target"]);
  }
});

test("the name of a product may be typed in two words", () => {
  for (const [name, typed] of [
    ["SketchUp", "autocad, sketch up and mood boards"],
    ["AutoCAD", "auto cad"],
    ["JavaScript", "some java script"],
    ["SharePoint", "share point"],
    ["QuickBooks", "quick books"],
  ] as const) {
    assert.deepEqual(namedTerms([name], typed), [name], typed);
  }
  for (const [name, typed] of [
    ["InDesign", "experience in design"],
    ["JavaScript", "java or script"],
    ["JavaScript", "java, script"],
    ["SketchUp", "sketch"],
    ["SketchUp", "no excel or sketch up"],
    ["SharePoint", "no excel, word or share point"],
    ["Sketching", "sketch ing"],
    // Ordinary words more often than the product.
    ["ServiceNow", "he works in customer service now"],
    ["OneNote", "there was one note about training"],
    ["OneDrive", "only one drive"],
  ] as const) {
    assert.deepEqual(namedTerms([name], typed), [], typed);
  }
});

test("a job title may be named without its level", () => {
  for (const [title, typed] of [
    ["Registered Veterinary Nurse", "veterinary nurse"],
    ["Registered Veterinary Nurse", "a vet nurse"],
    ["Registered Veterinary Nurse", "RVN"],
    ["Senior Data Engineer", "data engineer"],
    ["Head Pastry Chef", "pastry chef"],
    ["Lead Software Engineer", "software engineer"],
    ["Junior Data Engineer", "data engineer"],
  ] as const) {
    assert.deepEqual(namedTerms([title], typed), [title], `${title} / ${typed}`);
  }
  for (const [title, typed] of [
    ["Registered Nurse", "nurse"],
    ["Head Chef", "chef"],
    ["Head of Marketing", "marketing"],
    ["Lead Generation", "generation"],
    ["Senior Data Engineer", "junior data engineer"],
    ["Senior Data Engineer", "graduate data engineer"],
    ["Senior Data Engineer", "data engineer intern"],
    ["Senior Store Manager", "assistant store manager"],
    ["Senior Store Manager", "deputy store manager"],
    ["Head Pastry Chef", "assistant pastry chef"],
    ["Senior Data Engineer", "no data engineer"],
    ["Registered Veterinary Nurse", "dental nurse"],
  ] as const) {
    assert.deepEqual(namedTerms([title], typed), [], `${title} / ${typed}`);
  }
});

test("eDNA is environmental DNA, and Edna is a person", () => {
  assert.deepEqual(namedTerms(["environmental DNA"], "seagrass and edna"), ["environmental DNA"]);
  assert.deepEqual(matchTerms(["environmental DNA"], "Took eDNA samples"), ["environmental DNA"]);
  assert.deepEqual(matchTerms(["environmental DNA"], "Edna Marsh, Leeds"), []);
});

test("a certificate or diploma keeps the word that says its level", () => {
  for (const [line, terms] of [
    ["Postgraduate Certificate in Education", ["Postgraduate Certificate in Education"]],
    ["Postgraduate Diploma in Law", ["Postgraduate Diploma in Law"]],
    ["Graduate Diploma in Law", ["Graduate Diploma in Law"]],
    ["Advanced Diploma in Accounting", ["Advanced Diploma in Accounting"]],
    ["Professional Certificate in Marketing", ["Professional Certificate in Marketing"]],
    ["Higher Diploma in Computing", ["Higher Diploma in Computing"]],
    ["Diploma in Law", ["Diploma in Law"]],
    ["He is a graduate. Diploma in Law", ["Diploma in Law"]],
    // The whole name is longer than a label may be.
    ["Postgraduate Certificate in Higher Education (PGCert)", ["Postgraduate Certificate"]],
    ["Professional Diploma in Digital Marketing", ["Professional Diploma", "Digital Marketing"]],
    ["Professional Graduate Certificate in Education", ["Professional Graduate Certificate"]],
    ["Advanced Professional Certificate in Education", ["Advanced Professional Certificate"]],
  ] as const) {
    assert.deepEqual(termsFromText(line), terms, line);
  }
});
