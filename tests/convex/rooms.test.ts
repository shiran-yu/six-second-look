/// <reference types="vite/client" />
import aggregateTest from "@convex-dev/aggregate/test";
import rateLimiterTest from "@convex-dev/rate-limiter/test";
import { convexTest } from "convex-test";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api, internal } from "../../convex/_generated/api";
import schema from "../../convex/schema.ts";
import { demoPages } from "../../shared/demo/pages.ts";

const modules = import.meta.glob("../../convex/**/*.*s");
const OWNER = "owner-key";
const SLUG = "slug";

async function withPage(kind: "user" | "demo" = "user") {
  const t = convexTest(schema, modules);
  aggregateTest.register(t);
  rateLimiterTest.register(t);
  await t.run(async (ctx) => {
    const resumeId = await ctx.db.insert("resumes", {
      kind,
      slug: SLUG,
      ownerKey: OWNER,
      guestKey: "guest",
      roleOptions: ["Platform Engineer", "Nurse"],
      roleAnswer: 0,
      pageStorageId: await ctx.storage.store(new Blob(["page"])),
      pageWidth: 1240,
      pageHeight: 1754,
      blurDataUrl: "data:image/webp;base64,UklGRg==",
      missingTerms: [],
      expiresAt: Date.now() + 86_400_000,
    });
    const box = { x: 0.1, y: 0.2, width: 0.2, height: 0.02 };
    await ctx.db.insert("terms", { resumeId, label: "Python", kind: "target", asked: true, box });
    await ctx.db.insert("terms", { resumeId, label: "Terraform", kind: "target", asked: false, box });
    await ctx.db.insert("terms", { resumeId, label: "Kotlin", kind: "decoy", asked: false });
    await ctx.db.insert("terms", { resumeId, label: "Helm", kind: "extra", asked: false, box });
  });
  return t;
}

async function withRoom(kind?: "user" | "demo") {
  const t = await withPage(kind);
  const page = kind === "demo" ? { slug: SLUG } : { ownerKey: OWNER };
  const { hostKey } = await t.mutation(api.rooms.open, { page, guestKey: "guest" });
  const host = async () => (await t.query(api.rooms.forHost, { hostKey }))!;
  const { code } = await host();
  const join = (reviewerKey: string) => t.mutation(api.rooms.join, { code, reviewerKey });
  const begin = (reviewerKey: string) =>
    t.mutation(api.looks.begin, { slug: SLUG, reviewerKey, roomCode: code });
  const start = () => t.mutation(api.rooms.start, { hostKey });
  const named = async () =>
    Object.fromEntries((await host()).terms.map(({ label, named }) => [label, named]));
  return { t, hostKey, code, host, join, begin, start, named };
}

/** The page goes on screen. */
async function openLook(t: Awaited<ReturnType<typeof withPage>>, ticket: string) {
  await t.mutation(internal.looks.open, { ticket });
}

async function untilClosed(t: Awaited<ReturnType<typeof withPage>>) {
  vi.advanceTimersByTime(8_000); // not to the end of the room, which is scheduled too
  await t.finishInProgressScheduledFunctions();
}

/** The page has been on screen and the server has closed the look. */
async function look(t: Awaited<ReturnType<typeof withPage>>, ticket: string) {
  await openLook(t, ticket);
  await untilClosed(t);
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

test("nobody gets the page's address or a look before the host starts", async () => {
  const { t, code, join, begin, start } = await withRoom();
  await join("ann");
  const reader = () => t.query(api.rooms.forReader, { code, reviewerKey: "ann" });
  expect(await reader()).toEqual({ kind: "user", slug: null, isSeated: true });
  await expect(begin("ann")).rejects.toThrow("The host has not started yet.");
  await start();
  expect((await reader())?.slug).toBe(SLUG);
  await begin("ann");
});

test("the host sees how far everyone is, and how many named each term", async () => {
  const { t, host, join, begin, start, named } = await withRoom();
  await join("ann");
  await join("ben");
  await join("ann"); // a reload takes no second seat
  expect((await host()).stages).toEqual(["waiting", "waiting"]);
  await start();
  const ann = await begin("ann");
  const ben = await begin("ben");
  expect((await host()).stages).toEqual(["waiting", "waiting"]); // the page is on its way
  await openLook(t, ann.ticket);
  await openLook(t, ben.ticket);
  expect((await host()).stages).toEqual(["looking", "looking"]);
  await untilClosed(t);
  expect((await host()).stages).toEqual(["writing", "writing"]);

  // A mark while somebody still writes would tell them that the guess is right.
  await t.mutation(api.live.write, { ticket: ann.ticket, words: "python" });
  expect(await named()).toEqual({ Python: 0, Terraform: 0 });
  await t.mutation(api.looks.recall, { ticket: ann.ticket, remembered: "python, helm" });
  await t.mutation(api.looks.recall, { ticket: ben.ticket, remembered: "python and kotlin" });
  expect(await named()).toEqual({ Python: 2, Terraform: 0, Kotlin: 1, Helm: 1 });
  expect((await host()).stages).toEqual(["locked", "locked"]);

  await t.mutation(api.looks.answer, {
    ticket: ann.ticket,
    roleChoice: 0,
    tappedTermIds: [],
    glance: { x: 0.5, y: 0.5 },
    call: "yes",
  });
  expect((await host()).stages.toSorted()).toEqual(["done", "locked"]);
  expect((await named()).Python).toBe(2); // the count outlives the look
});

test("the big screen's address gives nothing away before the start", async () => {
  const { host, start } = await withRoom();
  expect(await host()).toMatchObject({ isStarted: false, slug: null, imageUrl: null, terms: [] });
  await start();
  const after = await host();
  expect(after.slug).toBe(SLUG);
  expect(after.imageUrl).not.toBeNull();
  expect(after.terms.map(({ label }) => label)).toEqual(["Python", "Terraform"]);
});

test("a look that another one replaces does not hold the room up", async () => {
  const { t, host, join, begin, start } = await withRoom("demo");
  await join("ann");
  await start();
  await look(t, (await begin("ann")).ticket);
  expect((await host()).stages).toEqual(["writing"]);
  await t.mutation(api.looks.begin, { slug: SLUG, reviewerKey: "ann" }); // the same example, outside
  expect((await host()).stages).toEqual(["waiting"]);
});

test("a phone that has left does not hold the words back", async () => {
  const { t, host, join, begin, start } = await withRoom("demo");
  await join("ann");
  await join("ben");
  await start();
  const ann = await begin("ann");
  const ben = await begin("ben");
  await openLook(t, ann.ticket);
  await openLook(t, ben.ticket);
  await untilClosed(t);
  await t.mutation(api.looks.recall, { ticket: ann.ticket, remembered: "python" });
  vi.advanceTimersByTime(3 * 60_000 + 1_000);
  await t.finishInProgressScheduledFunctions();
  expect((await host()).stages).toEqual(["done", "away"]);
  // Somebody slow is still heard.
  await t.mutation(api.looks.recall, { ticket: ben.ticket, remembered: "python" });
  expect((await host()).stages).toEqual(["done", "done"]);
  expect((await host()).terms.find(({ label }) => label === "Python")?.named).toBe(2);
});

test("the first look from a seat waits for no counter, the next one is counted", async () => {
  const { t, join, begin, start } = await withRoom("demo");
  const outside = () => t.mutation(api.looks.begin, { slug: SLUG, reviewerKey: "ann" });
  for (let count = 0; count < 120; count++) await outside(); // all that one caller may begin
  await expect(outside()).rejects.toThrow("a lot of tries");
  await join("ann");
  await start();
  await begin("ann");
  await expect(begin("ann")).rejects.toThrow("a lot of tries");
});

test("the review link of a real page opens no room", async () => {
  const t = await withPage("user");
  await expect(
    t.mutation(api.rooms.open, { page: { slug: SLUG }, guestKey: "guest" }),
  ).rejects.toThrow("no longer available");
  const demo = await withRoom("demo");
  expect((await demo.host()).imageUrl).toBeNull();
});

test("somebody without a seat, or with another room's code, does not begin", async () => {
  const { t, begin, start } = await withRoom();
  await start();
  await expect(begin("stranger")).rejects.toThrow("Reload the page to join the room.");
  await expect(
    t.mutation(api.looks.begin, { slug: SLUG, reviewerKey: "ann", roomCode: "wrong2" }),
  ).rejects.toThrow("This room is closed.");
});

test("a real page is seen once, in a room too", async () => {
  const { t, join, begin, start } = await withRoom();
  await join("ann");
  await start();
  const { ticket } = await begin("ann");
  await look(t, ticket);
  await t.mutation(api.looks.recall, { ticket, remembered: "python" });
  await expect(begin("ann")).rejects.toThrow();
});

test("a room takes sixty people", async () => {
  const { t, join, host } = await withRoom();
  for (let index = 0; index < 60; index++) await join(`person-${index}`);
  await expect(join("one too many")).rejects.toThrow("full");
  expect((await host()).stages).toHaveLength(60);
  const places = await t.run(async (ctx) => (await ctx.db.query("seats").collect()).map(({ place }) => place));
  expect(new Set(places).size).toBe(60);
});

test("joining twice takes one place, and a key that no browser makes takes none", async () => {
  const { join, host } = await withRoom();
  await join("ann");
  await join("ann");
  await expect(join("x".repeat(65))).rejects.toThrow("Reload");
  expect((await host()).stages).toHaveLength(1);
});

test("a closed room, an old one and one of a deleted page leave nothing, and a look goes on", async () => {
  const left = (t: Awaited<ReturnType<typeof withPage>>) =>
    t.run(async (ctx) => [
      (await ctx.db.query("rooms").collect()).length,
      (await ctx.db.query("seats").collect()).length,
    ]);
  const closed = await withRoom();
  await closed.join("ann");
  await closed.start();
  const { ticket } = await closed.begin("ann");
  await look(closed.t, ticket);
  await closed.t.mutation(api.rooms.end, { hostKey: closed.hostKey });
  expect(await left(closed.t)).toEqual([0, 0]);
  expect(await closed.t.query(api.rooms.forHost, { hostKey: closed.hostKey })).toBeNull();
  await closed.t.mutation(api.looks.recall, { ticket, remembered: "python" });

  const old = await withRoom();
  await old.join("ann");
  vi.advanceTimersByTime(3 * 60 * 60_000 + 1);
  await expect(old.join("ben")).rejects.toThrow("This room is closed.");
  await old.t.finishInProgressScheduledFunctions();
  expect(await left(old.t)).toEqual([0, 0]);

  const swept = await withRoom();
  await swept.join("ann");
  await swept.t.run(async (ctx) => {
    const room = await ctx.db.query("rooms").first();
    await ctx.db.patch("rooms", room!._id, { expiresAt: Date.now() });
  });
  await swept.t.mutation(internal.rooms.clearOld, {});
  expect(await left(swept.t)).toEqual([0, 0]);

  const deleted = await withRoom();
  await deleted.join("ann");
  await deleted.t.mutation(api.resumes.remove, { ownerKey: OWNER });
  for (let step = 0; step < 5; step++) {
    vi.advanceTimersByTime(1_000); // not to the end of the room
    await deleted.t.finishInProgressScheduledFunctions();
  }
  expect(await left(deleted.t)).toEqual([0, 0]);
});

test("a room sees the other words of a made-up page too", async () => {
  const { t, host, join, start } = await withRoom("demo");
  await t.run(async (ctx) => {
    const resume = await ctx.db.query("resumes").first();
    if (resume !== null) await ctx.db.patch("resumes", resume._id, { slug: "demo-3" });
  });
  const beginHere = async (reviewerKey: string) => {
    const { code } = await host();
    return await t.mutation(api.looks.begin, { slug: "demo-3", reviewerKey, roomCode: code });
  };
  await join("one");
  await join("two");
  await start();
  for (const [key, words] of [["one", "a team of 26, choir"], ["two", "choir, a violin"]] as const) {
    const { ticket } = await beginHere(key);
    await openLook(t, ticket);
    await untilClosed(t);
    expect((await host()).printed.map(({ label }) => label)).toEqual(key === "one" ? [] : ["team of 26", "choir"]);
    await t.mutation(api.looks.recall, { ticket, remembered: words });
  }
  expect((await host()).printed.map(({ label }) => label)).toEqual(["team of 26", "choir"]);
  // A second look on the same phone starts empty.
  await beginHere("one");
  await beginHere("two");
  expect((await host()).printed).toEqual([]);
});

/** A room for the first real example, with its sample answers, before the start. */
async function withExampleRoom() {
  const t = convexTest(schema, modules);
  aggregateTest.register(t);
  rateLimiterTest.register(t);
  const { slug, svg } = demoPages[0]!;
  const pageStorageId = await t.run((ctx) => ctx.storage.store(new Blob([svg], { type: "image/svg+xml" })));
  await t.mutation(internal.seed.putPage, { slug, pageStorageId });
  const { hostKey } = await t.mutation(api.rooms.open, { page: { slug }, guestKey: "guest" });
  const host = async () => (await t.query(api.rooms.forHost, { hostKey }))!;
  const sendPractice = () => t.mutation(api.rooms.sendPractice, { hostKey });
  const start = () => t.mutation(api.rooms.start, { hostKey });
  const wait = async (ms: number) => {
    vi.advanceTimersByTime(ms);
    await t.finishInProgressScheduledFunctions();
  };
  const inTables = () =>
    t.run(async (ctx) => ({
      looks: (await ctx.db.query("looks").collect()).length,
      answers: (await ctx.db.query("answers").collect()).length,
      seats: (await ctx.db.query("seats").collect()).length,
    }));
  return { t, slug, hostKey, host, sendPractice, start, wait, inTables };
}

test("practice readers go through a room at their own times and leave nothing in any results", async () => {
  const { t, slug, host, sendPractice, start, wait, inTables } = await withExampleRoom();
  const before = await inTables();
  const results = () => t.query(api.results.forDemo, { slug });
  const resultsBefore = await results();
  await sendPractice();
  await sendPractice(); // a second press
  const all = (stage: string) => Array.from({ length: 5 }, () => stage);
  expect(await host()).toMatchObject({ stages: all("waiting"), practiceStages: all("waiting") });

  await start();
  await start();
  await wait(2_900);
  expect((await host()).stages).toEqual(all("waiting")); // the countdown
  await wait(1_100);
  expect((await host()).stages).toEqual(all("looking"));
  await wait(4_900);
  expect((await host()).stages).toEqual(all("looking"));
  await wait(1_100);
  expect((await host()).stages).toEqual(all("writing"));
  await wait(3_000);
  expect((await host()).stages).toEqual(all("writing"));
  expect((await host()).terms.every(({ named }) => named === 0)).toBe(true);
  await wait(1_000);
  expect((await host()).stages.toSorted()).toEqual(["locked", ...all("writing").slice(1)]);
  await wait(10_000);
  const answered = await host();
  expect(answered.stages.every((stage) => stage === "locked" || stage === "done")).toBe(true);
  expect(answered.stages).toContain("locked");
  await wait(6_000);
  const after = await host();
  expect(after).toMatchObject({ stages: all("done"), practiceStages: all("done") });
  const counts = after.terms.map(({ named }) => named).filter((named) => named > 0);
  expect(new Set(counts).size).toBeGreaterThan(1); // some terms stuck with more readers than others
  expect(after.printed.length).toBeGreaterThan(0);

  expect(await inTables()).toEqual({ ...before, seats: 5 });
  expect(await results()).toEqual(resultsBefore);
});

test("somebody real is counted beside the practice readers", async () => {
  const { t, slug, host, sendPractice, start, wait } = await withExampleRoom();
  const { code } = await host();
  await t.mutation(api.rooms.join, { code, reviewerKey: "ann" });
  await sendPractice();
  await start();
  const { ticket } = await t.mutation(api.looks.begin, { slug, reviewerKey: "ann", roomCode: code });
  await openLook(t, ticket);
  for (let step = 0; step < 7; step++) await wait(5_000); // one jump would run two stages at once
  const during = await host();
  expect(during.stages.toSorted()).toEqual([...Array<string>(5).fill("done"), "writing"]);
  expect(during.practiceStages).toHaveLength(5);
  const triage = async () => (await host()).terms.find(({ label }) => label === "Triage")!.named;
  const named = await triage();
  await t.mutation(api.looks.recall, { ticket, remembered: "triage" });
  expect(await triage()).toBe(named + 1);
});

test("practice readers come to no real page, no closed room, no full one and none that has started", async () => {
  const own = await withRoom("user");
  await expect(own.t.mutation(api.rooms.sendPractice, { hostKey: own.hostKey })).rejects.toThrow("made-up resumes only");
  expect((await own.host()).stages).toEqual([]);
  await expect(own.t.mutation(api.rooms.sendPractice, { hostKey: "wrong" })).rejects.toThrow("This room is closed.");

  const full = await withExampleRoom();
  const { code } = await full.host();
  for (let index = 0; index < 56; index++) {
    await full.t.mutation(api.rooms.join, { code, reviewerKey: `person-${index}` });
  }
  await expect(full.sendPractice()).rejects.toThrow("no room for five more");
  expect(await full.host()).toMatchObject({ practiceStages: [] });
  expect((await full.host()).stages).toHaveLength(56);

  const started = await withExampleRoom();
  await started.start();
  await started.sendPractice();
  expect((await started.host()).stages).toEqual([]);
});

test("a room that closes or loses its page in the middle takes its practice readers with it", async () => {
  const closed = await withExampleRoom();
  await closed.sendPractice();
  await closed.start();
  await closed.wait(14_000);
  await closed.t.mutation(api.rooms.end, { hostKey: closed.hostKey });
  await closed.wait(30_000);
  expect((await closed.inTables()).seats).toBe(0);
  const steps = await closed.t.run((ctx) => ctx.db.system.query("_scheduled_functions").collect());
  expect(steps.filter(({ state }) => state.kind === "failed")).toEqual([]); // they met seats that are gone
  await expect(closed.sendPractice()).rejects.toThrow("This room is closed.");

  const deleted = await withExampleRoom();
  await deleted.sendPractice();
  await deleted.t.run(async (ctx) => {
    const resume = await ctx.db.query("resumes").first();
    await ctx.db.delete("resumes", resume!._id);
  });
  await deleted.start();
  await expect(deleted.sendPractice()).rejects.toThrow("This room is closed.");
  await deleted.wait(30_000);
  const stages = await deleted.t.run(async (ctx) => (await ctx.db.query("seats").collect()).map(({ stage }) => stage));
  expect(stages).toEqual(Array(5).fill("waiting"));
});
