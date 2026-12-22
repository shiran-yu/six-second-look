import assert from "node:assert/strict";
import { test } from "node:test";
import { demoResumes } from "../../scripts/demo/resumes.ts";
import { impliedSkills, languages, occupations } from "../../shared/lexicon.ts";
import { americanTitles, jobFamilies } from "../../shared/jobs.ts";
import type { JobFamily } from "../../shared/jobs.ts";
import { parsePastedPosting } from "../../shared/posting.ts";
import { absentFrom, buildTest, familyOf, inWordLists, isName, oneOf, pickDecoys } from "../../shared/terms.ts";
import type { TermToMatch, TestPosting } from "../../shared/terms.ts";
import { fixtures } from "./fixtures.ts";

type Page = { resumeText: string; posting: TestPosting; roleTitle: string | null };

const labelsIn = (line: string): string[] => line.split("; ").map((entry) => entry.split("|")[0]!);
const inFamilies = (part: keyof JobFamily): string[] => jobFamilies.flatMap((family) => labelsIn(family[part]));

const isTitle = oneOf([
  ...occupations.flatMap((occupation) => occupation.titles.flat()),
  ...inFamilies("earlierJobs"),
  ...americanTitles.values(),
]);
const isLanguage = oneOf(languages);
const isListedName = oneOf([...inFamilies("tools"), ...inFamilies("certificates")]);
const isAnyName = (label: string): boolean => isName(label) || isListedName(label);
const isListedAbility = oneOf(inFamilies("abilities"));
const isAbility = (label: string): boolean =>
  (inWordLists(label) || isListedAbility(label)) && !isAnyName(label) && !isTitle(label) && !isLanguage(label);

// What somebody who never saw the page could go by.
const blindRules: Record<string, (label: string) => boolean> = {
  "every name": isAnyName,
  "everything but names": (label) => !isAnyName(label),
  "every job title": isTitle,
  "every language": isLanguage,
  "every ability": isAbility,
  "every employer": (label) => !inWordLists(label) && !isAnyName(label) && !isTitle(label) && !isAbility(label),
  "starts with a capital": (label) => /^\p{Lu}/u.test(label),
  "a capital on every word": (label) => label.includes(" ") && !/(?:^| )\p{Ll}/u.test(label),
  "all capitals": (label) => label === label.toUpperCase(),
  "more than one word": (label) => label.includes(" "),
  "ten letters or more": (label) => label.length >= 10,
  "fifteen letters or more": (label) => label.length >= 15,
};

function blindScores(pages: readonly Page[], seeds: number): Record<string, number> {
  const tests = pages.flatMap((page) =>
    Array.from({ length: seeds }, (_, seed) => {
      const built = buildTest({ ...page, seed });
      if (!built.ok) throw new Error(built.error);
      return built.terms;
    }),
  );
  return Object.fromEntries(
    Object.entries(blindRules).map(([name, taps]) => {
      const scores = tests.map((terms) => {
        const share = (kind: "target" | "decoy"): number => {
          const ofKind = terms.filter((term) => term.kind === kind);
          return ofKind.filter((term) => taps(term.label)).length / ofKind.length;
        };
        return share("target") - share("decoy");
      });
      return [name, scores.reduce((sum, score) => sum + score, 0) / scores.length];
    }),
  );
}

test("tapping by kind, without the page, scores within 20 points of 0", () => {
  const fixturePages = fixtures.map(({ resume, role, postingTerms }) => ({
    resumeText: resume,
    posting: { title: role, terms: postingTerms },
    roleTitle: role,
  }));
  const demoPages = demoResumes.map(({ layout, posting }) => ({
    resumeText: layout.lines.map((line) => line.text).join("\n"),
    posting: parsePastedPosting(posting),
    roleTitle: null,
  }));
  for (const [pages, seeds] of [[fixturePages, 15], [demoPages, 40]] as const) {
    for (const [rule, score] of Object.entries(blindScores(pages, seeds))) {
      assert.ok(Math.abs(score) < 0.2, `${rule}: ${score.toFixed(2)}`);
    }
  }
});

const nursing = familyOf(["Staff Nurse"], "")!;

// What twenty seeds put beside this one target.
function decoysLike(target: TermToMatch, pageText: string, missingTerms: readonly string[] = []): string[] {
  const input = { pageText, missingTerms, targets: [target], occupation: "healthcare", family: nursing, avoid: [], count: 1 };
  return Array.from({ length: 20 }, (_, seed) => pickDecoys({ ...input, seed })).flat().map(({ label }) => label);
}

test("an employer is matched by an invented one that fits the job", () => {
  const like = (label: string): string[] => decoysLike({ label, category: "organisation" }, label);
  const labels = like("Harbour Street Hospital");
  assert.equal(labels.length, 20);
  for (const label of labels) {
    assert.ok(labelsIn(nursing.employers).some((form) => label.endsWith(` ${form}`)), label);
    assert.ok(!label.endsWith("Hospital"), "the page already says that word");
  }
  assert.ok(like("Brightwire Care Ltd").every((label) => label.endsWith(" Ltd")));
  assert.ok(like("THE GILDED EEL").every((label) => label === label.toUpperCase()));
  assert.ok(like("Northdale University").every((label) => / (?:College|Institute of Technology)$/.test(label)));
});

test("a tool, an ability and an earlier job come from the family of the job", () => {
  const page = "Staff nurse. Epic. wound care. Cleaner";
  const beside = (label: string, category: TermToMatch["category"]): string[] => decoysLike({ label, category }, page);
  const comesFrom = (labels: string[], ...parts: (keyof JobFamily)[]): void => {
    const isListed = oneOf(parts.flatMap((part) => labelsIn(nursing[part])));
    assert.equal(labels.length, 20);
    for (const label of labels) assert.ok(isListed(label), label);
  };
  comesFrom(beside("Epic", "name"), "tools");
  comesFrom(beside("wound care", "skill"), "abilities");
  comesFrom(beside("Cleaner", "title"), "earlierJobs");
});

test("the family is that of the role, unless the page says clearly more of its own title", () => {
  const driving = "Driver. tanker work. curtainsiders. low loader work. night trunking";
  assert.equal(familyOf(["Delivery Driver", "HGV Driver"], "Driver"), familyOf(["Delivery Driver"], ""));
  assert.equal(familyOf(["Delivery Driver", "HGV Driver"], driving), familyOf(["HGV Driver"], ""));
  assert.equal(familyOf(["Chief Happiness Wizard"], ""), undefined);
});

test("a language and a degree are matched by likely ones", () => {
  const languagesLike = decoysLike({ label: "Punjabi", category: "language" }, "Punjabi");
  assert.ok(languagesLike.every((label) => ["Urdu", "Bengali", "Hindi", "Gujarati", "Tamil"].includes(label)), languagesLike.join());
  const degreesLike = decoysLike({ label: "BSc", category: "degree" }, "BSc");
  assert.ok(degreesLike.length === 20 && !degreesLike.includes("PhD"), degreesLike.join());
});

test("a job title is matched by one the page and the role options leave out", () => {
  const input = { missingTerms: [], occupation: "healthcare", count: 1, targets: [{ label: "staff nurse", category: "title" as const }] };
  for (let seed = 0; seed < 30; seed++) {
    const [decoy] = pickDecoys({ ...input, pageText: "staff nurse", avoid: ["Midwife", "Paramedic"], seed });
    assert.ok(isTitle(decoy!.label) && !/nurse|midwife|paramedic/i.test(decoy!.label), decoy!.label);
    assert.equal(decoy!.label.charAt(0), decoy!.label.charAt(0).toLowerCase(), "written as the page writes its own");
  }
});

test("an ability is matched by one that neither the page nor the job suggests", () => {
  const isImplied = oneOf(impliedSkills);
  const labels = decoysLike({ label: "wound care", category: "skill" }, "Staff nurse. wound care. Took bloods on the ward");
  assert.equal(labels.length, 20);
  for (const label of labels) {
    assert.ok(!isName(label) && !isImplied(label), label);
    assert.ok(!["phlebotomy", "venepuncture", "patient care"].includes(label), label);
  }
});

test("a name the posting asks for comes first, but no ability it asks for", () => {
  const input = { pageText: "Payroll clerk", occupation: "retail", avoid: [], count: 5, seed: 1 };
  const targets = [{ label: "stock counts", category: "skill" as const }, { label: "Xero", category: "name" as const }];
  const decoys = pickDecoys({ ...input, targets, missingTerms: ["leadership", "Loss Prevention", "Spanish", "Magento"] });
  assert.deepEqual(decoys.filter((decoy) => decoy.asked).map((decoy) => decoy.label), ["Magento"]);
});

test("an employer that names the applicant's town is a target only when nothing better is left", () => {
  const history = ["Staff Nurse, Tarnley Infirmary", "Healthcare Assistant, Wexcombe Hospital", "Hāpai Clinic"].join("\n");
  const resumeText = `Ada Example\nTarnley\n\nSummary\nNurse.\n\nExperience\n${history}\nTriage. IV therapy. wound care. Epic. BSc Nursing. Polish. NMC Registration`;
  const built = buildTest({ resumeText, posting: null, roleTitle: "Staff Nurse", seed: 1 });
  assert.ok(built.ok);
  const targets = built.terms.filter((term) => term.kind === "target").map((term) => term.label);
  assert.ok(targets.includes("Wexcombe Hospital"), targets.join("; "));
  assert.ok(!targets.some((label) => /Tarnley|Hāpai/.test(label)), targets.join("; "));
});

test("a degree or a language is a target only when nothing better is left", () => {
  const history = "Staff Nurse, Wexcombe Hospital\nHealthcare Assistant, Orchard Lane Hospice";
  const targetsOf = (skills: string): string[] => {
    const resumeText = `Ada Example\n\nExperience\n${history}\n${skills}\nBSc Nursing. Polish`;
    const built = buildTest({ resumeText, posting: null, roleTitle: "Staff Nurse", seed: 1 });
    assert.ok(built.ok);
    return built.terms.filter((term) => term.kind === "target").map((term) => term.label);
  };
  assert.ok(!targetsOf("Triage. IV therapy. wound care. Epic. NMC Registration. Telemetry").some((label) => /BSc|Polish/.test(label)));
  assert.ok(targetsOf("Triage").includes("BSc"));
});

test("no two decoys are rivals, and none is a rival of a tool on the page", () => {
  const targets = ["Revit", "RIBA", "ARB", "AutoCAD", "NBS"].map((label) => ({ label, category: "name" as const }));
  const input = { pageText: "Architect. Revit", missingTerms: [], targets, occupation: "engineering", family: familyOf(["Architect"], ""), avoid: [], count: 5 };
  for (let seed = 0; seed < 20; seed++) {
    const labels = pickDecoys({ ...input, seed }).map(({ label }) => label);
    assert.equal(labels.length, 5);
    assert.ok(!labels.some((label) => /ArchiCAD|Vectorworks/.test(label)), labels.join("; "));
    assert.ok(labels.filter((label) => /V-Ray|Lumion|Enscape|Twinmotion|D5 Render/.test(label)).length <= 1, labels.join("; "));
  }
});

test("no family offers a term that the page of the job already says", () => {
  for (const { resume, role, postingTerms } of fixtures) {
    const isAbsent = absentFrom(resume);
    const built = buildTest({ resumeText: resume, posting: { title: role, terms: postingTerms }, roleTitle: role, seed: 5 });
    assert.ok(built.ok);
    for (const { kind, label } of built.terms) if (kind === "decoy") assert.ok(isAbsent(label), `${role}: ${label}`);
  }
});
