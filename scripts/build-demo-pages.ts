// Lays out the demo resumes, builds and checks their tests, and writes convex/demo/pages.ts.
// Run after changing anything in scripts/demo or shared: npm run demo:build

import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import type { DemoPage } from "../convex/demo/types.ts";
import { parsePastedPosting } from "../shared/posting.ts";
import { buildTest } from "../shared/terms.ts";
import { problemsWith } from "./demo/check.ts";
import { demoResumes } from "./demo/resumes.ts";
import type { DemoResume } from "./demo/resumes.ts";
import { samplesBySlug } from "./demo/samples.ts";
import { drawPage } from "./demo/svg.ts";
import { drawThumbnail } from "./demo/thumbnail.ts";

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
  const { svg, boxes } = drawPage(
    layout,
    targets.map((term) => term.label),
  );
  const labels = [...targets, ...decoys].map((term) => term.label);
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
    terms: [...targets.map((term, index) => ({ ...term, box: boxes[index]! })), ...decoys],
    samples: samples.map(({ role, tapped, ...answer }) => ({
      ...answer,
      roleChoice: indexIn(test.roleOptions, role),
      tapped: tapped.map((label) => indexIn(labels, label)),
    })),
  };
  const fingerprint = createHash("sha256").update(JSON.stringify(page)).digest("hex").slice(0, 16);
  return { ...page, fingerprint };
}

const pages = demoResumes.map(buildPage);
const problems = pages.flatMap((page) =>
  problemsWith(page).map((problem) => `${page.slug}: ${problem}`),
);
if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}

writeFileSync(
  new URL("../convex/demo/pages.ts", import.meta.url),
  `// Written by scripts/build-demo-pages.ts. Do not edit.
// Every person, employer, posting and sample answer here is invented.

import type { DemoPage } from "./types.ts";

export const demoPages: DemoPage[] = ${JSON.stringify(pages, null, 2)};
`,
);
for (const page of pages) {
  console.log(`${page.slug}: ${Buffer.byteLength(page.svg)} bytes, ${page.terms.length} terms, all in place`);
}
