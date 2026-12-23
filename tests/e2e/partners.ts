// Calls the partners for real, through a deployed app, and adds what came back to
// tests/data/partner-runs.json. Run by hand, because it uses the credits of that deployment.
//   node tests/e2e/partners.ts <site> speech <audio file> "<the words spoken>"
//   node tests/e2e/partners.ts <site> postings <link> [<link> ...]

import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { extname } from "node:path";
import { ConvexHttpClient } from "convex/browser";
import { api } from "../../convex/_generated/api.js";

const RECORD = new URL("../data/partner-runs.json", import.meta.url);
const AUDIO_TYPES: Record<string, string> = { ".m4a": "audio/mp4", ".webm": "audio/webm" };

const [site, partner, ...given] = process.argv.slice(2);
assert.ok(site !== undefined && given.length > 0, "see the top of this file for how to run it");
const convex = new ConvexHttpClient(site.replace(".convex.site", ".convex.cloud"));
const key = crypto.randomUUID();

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Asks until the answer is settled, for two minutes at most. */
async function settled<Answer>(
  ask: () => Promise<Answer>,
  isWaiting: (answer: Answer) => boolean,
): Promise<{ answer: Answer; seconds: number }> {
  const start = Date.now();
  for (;;) {
    const answer = await ask();
    const seconds = Math.round((Date.now() - start) / 100) / 10;
    if (!isWaiting(answer)) return { answer, seconds };
    assert.ok(seconds < 120, "nothing came back in two minutes");
    await pause(500);
  }
}

async function speech(file: string, spoken: string): Promise<object> {
  assert.ok(await convex.query(api.speech.enabled, {}), "speech is off on this deployment");
  const { ticket } = await convex.mutation(api.looks.begin, { slug: "demo-3", reviewerKey: key });
  assert.equal((await fetch(`${site}/api/glimpse?ticket=${ticket}`)).status, 200);
  await settled(
    () => convex.query(api.looks.state, { ticket }),
    (look) => look?.state !== "closed",
  );

  const send = (agreed: string) =>
    fetch(`${site}/api/voice?ticket=${ticket}${agreed}`, {
      method: "POST",
      headers: { "Content-Type": AUDIO_TYPES[extname(file)] ?? "" },
      body: readFileSync(file),
    });
  const withoutAgreement = (await send("")).status;
  assert.equal(withoutAgreement, 400);
  const sent = await send("&agreed=yes");
  assert.ok(sent.ok, await sent.text());
  // The look is left unanswered, so the example's results do not change.
  const { answer, seconds } = await settled(
    () => convex.query(api.speech.get, { ticket }),
    (note) => note === null || note.status === "transcribing",
  );
  return { spoken, transcript: answer?.transcript, error: answer?.error, seconds, withoutAgreement };
}

async function posting(url: string): Promise<object> {
  const { postingId } = await convex.mutation(api.postings.request, { guestKey: key, url });
  const { answer, seconds } = await settled(
    () => convex.query(api.postings.get, { postingId }),
    (found) => found?.status === "reading",
  );
  return { url, seconds, ...answer };
}

const runs: object[] = existsSync(RECORD) ? JSON.parse(readFileSync(RECORD, "utf8")) : [];
const base = { partner: partner === "speech" ? "AssemblyAI" : "Firecrawl", site };
if (partner === "speech") {
  runs.push({ ...base, at: new Date().toISOString(), ...(await speech(given[0]!, given[1] ?? "")) });
} else {
  for (const url of given) {
    // A link that fails is part of the record.
    const read = await posting(url).catch((error: Error) => ({ url, error: error.message }));
    runs.push({ ...base, at: new Date().toISOString(), ...read });
  }
}
writeFileSync(RECORD, `${JSON.stringify(runs, null, 2)}\n`);
console.log(JSON.stringify(runs.slice(partner === "speech" ? -1 : -given.length), null, 2));
