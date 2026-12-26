// Turns the demo resumes into finished pages: the drawing, its test, and the sample answers.

import { createHash } from "node:crypto";
import type { DemoPage } from "../../shared/demo/types.ts";
import type { PrintedPage } from "../../shared/printed.ts";
import { parsePastedPosting } from "../../shared/posting.ts";
import { buildTest } from "../../shared/terms.ts";
import { printOf } from "./print.ts";
import { demoResumes } from "./resumes.ts";
import type { DemoResume } from "./resumes.ts";
import { samplesBySlug } from "./samples.ts";
import { drawPage } from "./svg.ts";
import { drawThumbnail } from "./thumbnail.ts";

const TARGETS = 7;
const DECOYS = 5;
const SAMPLES = 8;

function indexIn(list: readonly string[], item: string): number {
  const index = list.indexOf(item);
  if (index === -1) throw new Error(`"${item}" is not one of: ${list.join(", ")}`);
  return index;
}

function buildPage({ slug, title, posting: postingText, layout }: DemoResume): DemoPage {
  const posting = parsePastedPosting(postingText);
  if (posting.title === null || posting.employer === null) {
    throw new Error(`${slug}: the posting has no title or no employer.`);
  }
  const test = buildTest({
    resumeText: layout.lines.map((line) => line.text).join("\n"),
    posting,
    roleTitle: null,
    seed: slug,
  });
  if (!test.ok) throw new Error(`${slug}: ${test.error}`);

  const targets = test.terms.filter((term) => term.kind === "target");
  const decoys = test.terms.filter((term) => term.kind === "decoy");
  if (targets.length !== TARGETS || decoys.length !== DECOYS) {
    throw new Error(`${slug}: ${targets.length} targets and ${decoys.length} decoys.`);
  }
  const extras = test.extras.map((term) => ({ ...term, kind: "extra" as const }));
  // The samples count terms from the start, so the extras come last.
  const terms = [...targets, ...decoys, ...extras];
  const onPage = terms.filter((term) => term.kind !== "decoy").map((term) => term.label);
  const { svg, boxes } = drawPage(layout, onPage);
  const labels = terms.map((term) => term.label);
  const samples = samplesBySlug[slug] ?? [];
  if (samples.length !== SAMPLES) throw new Error(`${slug}: ${samples.length} sample answers.`);

  const page = {
    slug,
    title,
    width: layout.width,
    height: layout.height,
    svg,
    blurDataUrl: drawThumbnail(layout),
    roleOptions: test.roleOptions,
    roleAnswer: test.roleAnswer,
    posting: { title: posting.title, employer: posting.employer, terms: posting.terms },
    missingTerms: test.missingTerms,
    terms: terms.map((term) =>
      term.kind === "decoy" ? term : { ...term, box: boxes[onPage.indexOf(term.label)]! },
    ),
    samples: samples.map(({ role, tapped, ...answer }) => ({
      ...answer,
      roleChoice: indexIn(test.roleOptions, role),
      tapped: tapped.map((label) => indexIn(labels, label)),
    })),
  };
  const fingerprint = createHash("sha256").update(JSON.stringify(page)).digest("hex").slice(0, 16);
  return { ...page, fingerprint };
}

export function buildDemoPages(): DemoPage[] {
  return demoResumes.map(buildPage);
}

/** Apart from the pages, so that a change here does not replace them and delete their answers. */
export function buildPrint(): Record<string, PrintedPage> {
  return Object.fromEntries(demoResumes.map(({ slug, layout }) => [slug, printOf(layout)]));
}
