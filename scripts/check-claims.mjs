import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];

const fail = (msg) => errors.push(msg);
const read = (rel) => {
  const abs = path.join(root, rel);
  if (!fs.existsSync(abs)) {
    fail(`missing file: ${rel}`);
    return null;
  }
  return fs.readFileSync(abs, "utf8");
};
const exists = (rel) => fs.existsSync(path.join(root, rel));

// 1. hackathon.md size, placeholder and required headers
const logText = read("hackathon.md");
let logBytes = 0;
if (logText !== null) {
  logBytes = Buffer.byteLength(logText, "utf8");
  if (logBytes > 12000) fail(`hackathon.md is ${logBytes} bytes (limit 12000)`);
  if (/\bworking tree\b/i.test(logText)) fail('hackathon.md contains "working tree" placeholder');
  const requiredHeaders = [
    ["Project", /^- \*\*Project:\*\* \S/m],
    ["Live app", /^- \*\*(?:Live app|Live URL):\*\* https?:\/\//m],
    ["Repo", /^- \*\*(?:Repo|Repository):\*\* https?:\/\//m],
    ["Partner stack", /^- \*\*Partner stack:\*\* \S/m],
    ["## Partner evidence", /^## Partner evidence\s*$/m],
    ["## Log", /^## Log\s*$/m],
  ];
  for (const [label, re] of requiredHeaders) {
    if (!re.test(logText)) fail(`hackathon.md missing required header: ${label}`);
  }
}

// 2. CLAIMS.md stated count vs table rows, plus cited file paths
const claimsText = read("CLAIMS.md");
let claimCount = 0;
let claimRefs = 0;
if (claimsText !== null) {
  const countMatch = /\b(\d+)\s+claims:/i.exec(claimsText);
  if (!countMatch) {
    fail('CLAIMS.md missing "N claims:" count');
  } else {
    const stated = Number(countMatch[1]);
    const lines = claimsText.split(/\r?\n/);
    let inTable = false;
    for (const line of lines) {
      if (/^\|(?:\s*:?-{3,}:?\s*\|)+\s*$/.test(line)) {
        inTable = true;
        continue;
      }
      if (inTable) {
        if (/^\|/.test(line)) claimCount += 1;
        else inTable = false;
      }
    }
    if (stated !== claimCount) {
      fail(`CLAIMS.md states ${stated} claims but table has ${claimCount} rows`);
    }
  }

  const seen = new Set();
  for (const m of claimsText.matchAll(/`((?:tests|shared|convex|src|scripts|docs)\/[^`\s]+)`/g)) {
    const rel = m[1];
    if (seen.has(rel)) continue;
    seen.add(rel);
    claimRefs += 1;
    if (!exists(rel)) fail(`CLAIMS.md cites missing path: ${rel}`);
  }
  for (const m of claimsText.matchAll(/!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
    const raw = m[1];
    if (/^(?:https?:|mailto:|#|\/)/i.test(raw)) continue;
    const rel = raw.split(/[?#]/)[0];
    if (!rel || seen.has(rel)) continue;
    seen.add(rel);
    claimRefs += 1;
    if (!exists(rel)) fail(`CLAIMS.md links missing local path: ${rel}`);
  }
  if (claimRefs === 0) fail("CLAIMS.md cited zero code paths");
}

// 3. src/pages/Judges.tsx /blob/main/ paths
const judgesText = read("src/pages/Judges.tsx");
let judgesRefs = 0;
if (judgesText !== null) {
  const seen = new Set();
  for (const m of judgesText.matchAll(/\/blob\/main\/([^"'`\s)$]+)/g)) {
    if (!m[1].includes("${")) seen.add(m[1]);
  }
  if (/\/blob\/main\/\$\{/.test(judgesText)) {
    for (const m of judgesText.matchAll(/\bcode\(\s*["']([^"']+)["']\s*\)/g)) {
      seen.add(m[1]);
    }
  }
  for (const rel of seen) {
    judgesRefs += 1;
    if (!exists(rel)) fail(`src/pages/Judges.tsx references missing /blob/main/ path: ${rel}`);
  }
  if (judgesRefs === 0) fail("src/pages/Judges.tsx referenced zero /blob/main/ paths");
}

// 4. README.md relative local links
const readmeText = read("README.md");
let readmeLinks = 0;
if (readmeText !== null) {
  const seen = new Set();
  for (const m of readmeText.matchAll(/!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
    const raw = m[1];
    if (/^(?:https?:|mailto:|#|\/)/i.test(raw)) continue;
    const rel = raw.split(/[?#]/)[0];
    if (!rel || seen.has(rel)) continue;
    seen.add(rel);
    readmeLinks += 1;
    if (!exists(rel)) fail(`README.md links missing local path: ${rel}`);
  }
  if (readmeLinks === 0) fail("README.md had zero relative local links");
}

// 5. Recorded JSON datasets parse and are non-empty
const dataFiles = [
  "tests/data/room-runs.json",
  "tests/data/viewing-times.json",
  "tests/data/partner-runs.json",
  "tests/data/absent-terms.json",
  "tests/data/real-postings.json",
];
for (const rel of dataFiles) {
  const raw = read(rel);
  if (raw === null) continue;
  try {
    const parsed = JSON.parse(raw);
    const nonEmpty = Array.isArray(parsed)
      ? parsed.length > 0
      : parsed !== null && typeof parsed === "object" && Object.keys(parsed).length > 0;
    if (!nonEmpty) fail(`${rel} is empty JSON`);
  } catch (err) {
    fail(`${rel} is invalid JSON: ${err instanceof Error ? err.message : String(err)}`);
  }
}

// 6. No local machine paths or draft placeholders in public docs or Judges page
const localPathRe = /(?:^|[\s(`"'])(?:\/(?:home|Users)\/[A-Za-z0-9._-]+\/|[A-Za-z]:\\Users\\)/;
const publicFiles = [
  "README.md",
  "hackathon.md",
  "CLAIMS.md",
  "LIMITS.md",
  "src/pages/Judges.tsx",
];
for (const rel of publicFiles) {
  const text = read(rel);
  if (text === null) continue;
  if (localPathRe.test(text)) fail(`${rel} contains a local machine path`);
  if (/\bworking tree\b/i.test(text)) fail(`${rel} contains "working tree" placeholder`);
}

if (errors.length > 0) {
  for (const err of errors) console.error(`check-claims: FAIL ${err}`);
  process.exit(1);
}

console.log(
  `check-claims: ok (hackathon.md ${logBytes}/12000B, ${claimCount} claims, ${claimRefs} claim paths, ${judgesRefs} Judges paths, ${readmeLinks} README links, ${dataFiles.length} data files)`,
);
