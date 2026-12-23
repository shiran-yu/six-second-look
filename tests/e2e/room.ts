// A full room on a deployment: 60 clients join at once, look at once and answer at once, twice.
//   node tests/e2e/room.ts https://<deployment>.convex.site [people]
// It uses an example page and gives first answers only, so nothing is counted in any result.

import assert from "node:assert/strict";
import { ConvexClient } from "convex/browser";
import { api } from "../../convex/_generated/api.js";
import { randomKey } from "../../shared/randomKey.ts";

const [site, count = "60"] = process.argv.slice(2);
if (site === undefined) throw new Error("Give the address of the site");
const people = Number(count);
const cloud = site.replace(".convex.site", ".convex.cloud");
const COUNTDOWN_MS = 3_000; // as in src/pages/Seat.tsx

const host = new ConvexClient(cloud, { logger: false });
const [demo] = await host.query(api.resumes.demos, {});
assert.ok(demo !== undefined, "the site has an example");
const { slug: example } = demo;
const phones = Array.from({ length: people }, () => ({ client: new ConvexClient(cloud, { logger: false }), reviewerKey: randomKey(32) }));
const failed: string[] = [];
const note = (what: string) => (error: unknown) => void failed.push(`${what}: ${String(error).slice(0, 160)}`);
const span = (times: number[]) => `${((Math.max(...times) - Math.min(...times)) / 1000).toFixed(2)} s`;

/** One room from the first join to the last first answer. */
async function round(): Promise<boolean> {
  const { hostKey } = await host.mutation(api.rooms.open, { page: { slug: example }, guestKey: randomKey(32) });
  const room = async () => {
    const view = await host.query(api.rooms.forHost, { hostKey });
    assert.ok(view !== null, "the room is open");
    return view;
  };
  const { code } = await room();

  const joinedFrom = Date.now();
  await Promise.all(
    phones.map(({ client, reviewerKey }) => client.mutation(api.rooms.join, { code, reviewerKey }).catch(note("join"))),
  );
  console.log(`${(await room()).stages.length} of ${people} joined in ${((Date.now() - joinedFrom) / 1000).toFixed(1)} s`);

  const heard: number[] = [];
  const shown: number[] = [];
  const looks = phones.map(async ({ client, reviewerKey }) => {
    const slug = await new Promise<string>((resolve) => {
      client.onUpdate(api.rooms.forReader, { code, reviewerKey }, (seat) => {
        if (seat?.slug != null) resolve(seat.slug);
      });
    });
    heard.push(Date.now());
    await new Promise((resolve) => setTimeout(resolve, COUNTDOWN_MS));
    const { ticket } = await client.mutation(api.looks.begin, { slug, reviewerKey, roomCode: code });
    const page = await fetch(`${site}/api/glimpse?ticket=${ticket}`);
    assert.equal(page.status, 200);
    await page.arrayBuffer();
    shown.push(Date.now());
    return { client, ticket };
  });
  for (const look of looks) look.catch(note("look"));
  await new Promise((resolve) => setTimeout(resolve, 2_000)); // all of them listen
  await host.mutation(api.rooms.start, { hostKey });
  const begun = (await Promise.allSettled(looks)).flatMap((look) => (look.status === "fulfilled" ? [look.value] : []));
  console.log(`${begun.length} of ${people} have the page. They heard the start within ${span(heard)}, and had it within ${span(shown)}`);

  await new Promise((resolve) => setTimeout(resolve, 8_500)); // the server closes a look after 7.5 s
  const word = (await room()).terms[0]?.label ?? "";
  const answeredFrom = Date.now();
  await Promise.all(
    begun.map(({ client, ticket }) =>
      client.mutation(api.looks.recall, { ticket, remembered: word }).catch(note("answer")),
    ),
  );
  const after = await room();
  const locked = after.stages.filter((stage) => stage === "locked").length;
  console.log(`${locked} of ${people} answered in ${((Date.now() - answeredFrom) / 1000).toFixed(1)} s`);
  const named = after.terms.find(({ label }) => label === word)?.named;
  console.log(`the big screen says "${word}": ${named} of ${locked}`);
  await host.mutation(api.rooms.end, { hostKey });
  return locked === people && named === people;
}

// The second time every phone has seen the page before, as when a crowd tried the example first.
const passed: boolean[] = [];
for (const which of ["first", "second"]) {
  console.log(`${which} round`);
  passed.push(await round());
}
await Promise.all([host, ...phones.map(({ client }) => client)].map((client) => client.close()));
if (failed.length > 0) console.error([...new Set(failed)].join("\n"));
process.exit(passed.every(Boolean) ? 0 : 1);
