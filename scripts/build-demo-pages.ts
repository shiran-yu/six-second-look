// Lays out the demo resumes, builds and checks their tests, and writes shared/demo/pages.ts and print.ts.
// Run after changing anything in scripts/demo or shared: npm run demo:build
// tests/unit/demo-pages.test.ts fails while the written pages are out of date.

import { writeFileSync } from "node:fs";
import { buildDemoPages, buildPrint } from "./demo/build.ts";
import { problemsWith } from "./demo/check.ts";

const pages = buildDemoPages();
const problems = pages.flatMap((page) =>
  problemsWith(page).map((problem) => `${page.slug}: ${problem}`),
);
if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}

writeFileSync(
  new URL("../shared/demo/pages.ts", import.meta.url),
  `// Written by scripts/build-demo-pages.ts. Do not edit.
// Every person, employer, posting and sample answer here is invented.

import type { DemoPage } from "./types.ts";

export const demoPages: DemoPage[] = ${JSON.stringify(pages, null, 2)};
`,
);
writeFileSync(
  new URL("../shared/demo/print.ts", import.meta.url),
  `// Written by scripts/build-demo-pages.ts. Do not edit.
// Every word of the made-up resumes and where it stands.

import type { PrintedPage } from "../printed.ts";

export const demoPrint: Readonly<Record<string, PrintedPage>> = ${JSON.stringify(buildPrint()).replaceAll('],["', '],\n["')};
`,
);
for (const page of pages) {
  console.log(`${page.slug}: ${Buffer.byteLength(page.svg)} bytes, ${page.terms.length} terms, all in place`);
}
