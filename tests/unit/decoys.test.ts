import assert from "node:assert/strict";
import { test } from "node:test";
import { demoResumes } from "../../scripts/demo/resumes.ts";
import { employerEndings, impliedSkills, languages, occupations } from "../../shared/lexicon.ts";
import { parsePastedPosting } from "../../shared/posting.ts";
import { buildTest, inWordLists, isName, oneOf, pickDecoys } from "../../shared/terms.ts";
import type { TermToMatch, TestPosting } from "../../shared/terms.ts";
import { fixtures } from "./fixtures.ts";

type Page = { resumeText: string; posting: TestPosting; roleTitle: string | null };

const isTitle = oneOf(occupations.flatMap((occupation) => occupation.titles.flat()));
const isLanguage = oneOf(languages);

// What somebody who never saw the page could go by.
const blindRules: Record<string, (label: string) => boolean> = {
  "every name": isName,
  "everything but names": (label) => !isName(label),
  "every job title": isTitle,
  "every language": isLanguage,
  "every ability": (label) => inWordLists(label) && !isName(label) && !isTitle(label) && !isLanguage(label),
  "every employer": (label) => !inWordLists(label) && !isName(label),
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

test("somebody who never saw the page scores about nothing", () => {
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

function decoysLike(target: TermToMatch, pageText: string, occupation = "healthcare"): string[] {
  return Array.from({ length: 20 }, (_, seed) =>
    pickDecoys({ pageText, missingTerms: [], targets: [target], occupation, avoid: [], count: 1, seed }),
  ).flatMap((decoys) => decoys.map(({ label }) => label));
}

test("an employer is matched by an invented one of the same form", () => {
  const like = (label: string): string[] => decoysLike({ label, category: "organisation" }, label);
  const hospitals = employerEndings.find((endings) => endings.includes("Infirmary"))!;
  for (const label of like("Harbour Street Infirmary")) {
    assert.ok(hospitals.some((ending) => label.endsWith(` ${ending}`)), label);
    assert.ok(!label.endsWith("Infirmary"), "the page already says that word");
  }
  assert.ok(like("Brightwire Electrical Ltd").every((label) => label.endsWith(" Ltd")));
  assert.ok(like("THE GILDED EEL").every((label) => label === label.toUpperCase()));
  assert.ok(like("Parcelo").every((label) => !label.includes(" ")));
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

test("an ability the posting asks for is never a decoy because of that", () => {
  const input = { pageText: "Payroll clerk", occupation: "retail", avoid: [], count: 5, seed: 1 };
  const targets = [{ label: "stock counts", category: "skill" as const }, { label: "Xero", category: "name" as const }];
  const decoys = pickDecoys({ ...input, targets, missingTerms: ["leadership", "Loss Prevention", "Spanish", "Magento"] });
  assert.deepEqual(decoys.filter((decoy) => decoy.asked).map((decoy) => decoy.label), ["Magento"]);
});
