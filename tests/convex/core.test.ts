/// <reference types="vite/client" />
import aggregateTest from "@convex-dev/aggregate/test";
import rateLimiterTest from "@convex-dev/rate-limiter/test";
import { convexTest } from "convex-test";
import type { TestConvex } from "convex-test";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api, internal } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import schema from "../../convex/schema.ts";

const modules = import.meta.glob("../../convex/**/*.*s");

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const GUEST_KEY = "guest-key-of-the-page-owner";
const REVIEWER_KEY = "reviewer-key-of-one-person";
const PAGE_BYTES = "the page image";
const BLUR_DATA_URL = "data:image/webp;base64,UklGRg==";

const TARGETS = ["Python", "Kubernetes", "Terraform", "PostgreSQL"];
const DECOYS = ["Salesforce", "Kotlin"];

type Backend = TestConvex<typeof schema>;

function startBackend(): Backend {
  const t = convexTest(schema, modules);
  aggregateTest.register(t);
  rateLimiterTest.register(t);
  return t;
}

async function storeFile(t: Backend, contents: string, type: string): Promise<Id<"_storage">> {
  return await t.run(async (ctx) => await ctx.storage.store(new Blob([contents], { type })));
}

function newPage(pageStorageId: Id<"_storage">) {
  return {
    guestKey: GUEST_KEY,
    pageStorageId,
    pageWidth: 1240,
    pageHeight: 1754,
    blurDataUrl: BLUR_DATA_URL,
    roleOptions: ["Platform Engineer", "Data Analyst", "Nurse", "Accountant"],
    roleAnswer: 0,
    missingTerms: ["Rust"],
    terms: [
      ...TARGETS.map((label, index) => ({
        label,
        kind: "target" as const,
        asked: index < 2,
        box: { x: 0.1, y: 0.1 + index * 0.2, width: 0.2, height: 0.02 },
      })),
      ...DECOYS.map((label) => ({ label, kind: "decoy" as const, asked: false })),
    ],
  };
}

async function createUserPage(t: Backend): Promise<{ slug: string; ownerKey: string }> {
  const pageStorageId = await storeFile(t, PAGE_BYTES, "image/webp");
  return await t.mutation(api.resumes.create, newPage(pageStorageId));
}

async function createDemoPage(t: Backend): Promise<{ slug: string; ownerKey: string }> {
  const pageStorageId = await storeFile(t, PAGE_BYTES, "image/svg+xml");
  const { terms, ...page } = newPage(pageStorageId);
  const addresses = { slug: "demo-under-test", ownerKey: "owner-key-of-the-demo-page" };
  await t.run(async (ctx) => {
    const resumeId = await ctx.db.insert("resumes", {
      ...page,
      ...addresses,
      kind: "demo",
      expiresAt: Date.UTC(9999, 0, 1),
    });
    for (const term of terms) await ctx.db.insert("terms", { resumeId, ...term });
  });
  return addresses;
}

async function beginLook(t: Backend, slug: string, reviewerKey = REVIEWER_KEY): Promise<string> {
  const { ticket } = await t.mutation(api.looks.begin, { slug, reviewerKey });
  return ticket;
}

async function waitForClose(t: Backend): Promise<void> {
  vi.advanceTimersByTime(8_000);
  await t.finishInProgressScheduledFunctions();
}

async function seePage(t: Backend, slug: string, reviewerKey = REVIEWER_KEY): Promise<string> {
  const ticket = await beginLook(t, slug, reviewerKey);
  const response = await t.fetch(`/glimpse?ticket=${ticket}`);
  expect(response.status).toBe(200);
  await waitForClose(t);
  return ticket;
}

async function chipIds(t: Backend, ticket: string, labels: string[]): Promise<Id<"terms">[]> {
  const questions = await t.query(api.looks.questions, { ticket });
  return (questions?.chips ?? [])
    .filter((chip) => labels.includes(chip.label))
    .map((chip) => chip.termId);
}

function answerWith(ticket: string, tappedTermIds: Id<"terms">[], remembered?: string) {
  return {
    ticket,
    roleChoice: 0,
    ...(remembered === undefined ? {} : { remembered }),
    tappedTermIds,
    glance: { x: 0.5, y: 0.25 },
    call: "yes" as const,
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-23T12:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

test("two requests with one ticket: one gets the page, the other gets nothing", async () => {
  const t = startBackend();
  const { slug } = await createUserPage(t);
  const ticket = await beginLook(t, slug);

  const responses = await Promise.all([
    t.fetch(`/glimpse?ticket=${ticket}`),
    t.fetch(`/glimpse?ticket=${ticket}`),
  ]);

  expect(responses.map((response) => response.status).sort()).toEqual([200, 410]);
  const served = responses.find((response) => response.status === 200);
  expect(await served?.text()).toBe(PAGE_BYTES);
  expect(served?.headers.get("Content-Type")).toBe("image/webp");
  expect(served?.headers.get("Cache-Control")).toBe("no-store");

  await waitForClose(t);
  expect((await t.fetch(`/glimpse?ticket=${ticket}`)).status).toBe(410);
  expect((await t.fetch("/glimpse?ticket=unknown")).status).toBe(410);
});

test("nothing about the questions leaks before the look is closed", async () => {
  const t = startBackend();
  const { slug } = await createUserPage(t);
  expect(await t.query(api.resumes.forReview, { slug })).toEqual({
    kind: "user",
    pageWidth: 1240,
    pageHeight: 1754,
  });

  const ticket = await beginLook(t, slug);
  expect(await t.query(api.looks.state, { ticket })).toEqual({ state: "ready", closesAt: null });
  expect(await t.query(api.looks.questions, { ticket })).toBeNull();

  const openedAt = Date.now();
  await t.fetch(`/glimpse?ticket=${ticket}`);
  expect(await t.query(api.looks.state, { ticket })).toEqual({
    state: "open",
    closesAt: openedAt + 7_500,
  });
  expect(await t.query(api.looks.questions, { ticket })).toBeNull();
  expect(await t.query(api.looks.reveal, { ticket })).toBeNull();

  await waitForClose(t);
  const questions = await t.query(api.looks.questions, { ticket });
  expect(questions?.roleOptions).toHaveLength(4);
  expect(questions?.chips.map((chip) => chip.label).sort()).toEqual([...TARGETS, ...DECOYS].sort());
  for (const chip of questions?.chips ?? []) {
    expect(Object.keys(chip).sort()).toEqual(["label", "termId"]);
  }
  expect(await t.query(api.looks.reveal, { ticket })).toBeNull();
});

test("an answer is refused while the page is waiting or showing", async () => {
  const t = startBackend();
  const { slug } = await createUserPage(t);
  const ticket = await beginLook(t, slug);

  const early = "The questions open when the six seconds are over";
  await expect(t.mutation(api.looks.answer, answerWith(ticket, []))).rejects.toThrow(early);
  await t.fetch(`/glimpse?ticket=${ticket}`);
  await expect(t.mutation(api.looks.answer, answerWith(ticket, []))).rejects.toThrow(early);
});

test("an answer is refused more than 15 minutes after the look", async () => {
  const t = startBackend();
  const { slug } = await createUserPage(t);
  const ticket = await seePage(t, slug);

  vi.advanceTimersByTime(16 * MINUTE);
  await expect(t.mutation(api.looks.answer, answerWith(ticket, []))).rejects.toThrow(
    "more than 15 minutes",
  );
});

test("an answer counts once and is scored on the server", async () => {
  const t = startBackend();
  const { slug, ownerKey } = await createUserPage(t);
  const ticket = await seePage(t, slug);
  const tapped = await chipIds(t, ticket, ["Python", "Kotlin"]);
  expect(tapped).toHaveLength(2);

  const given = answerWith(ticket, tapped, "They used Kubernetes, I think");
  await t.mutation(api.looks.answer, given);
  await expect(t.mutation(api.looks.answer, given)).rejects.toThrow("already answered");

  const reveal = await t.query(api.looks.reveal, { ticket });
  expect(reveal).toMatchObject({
    kind: "user",
    slug,
    roleCorrect: true,
    roleAnswer: "Platform Engineer",
    targets: 4,
    hits: 2,
    falseAlarms: 1,
    score: 0, // half the targets, half the decoys
  });

  const results = await t.query(api.results.forOwner, { ownerKey });
  expect(results).toMatchObject({ realCount: 1, sampleCount: 0, lookingNow: 0 });
  expect(results?.terms.find((term) => term.label === "Python")).toMatchObject({
    shown: 1,
    tapped: 1,
    recalled: 0,
  });
  expect(results?.terms.find((term) => term.label === "Kubernetes")).toMatchObject({
    tapped: 0,
    recalled: 1,
  });
  expect(await t.query(api.results.siteTotal, {})).toBe(1);
});

test("an answer with a term from another page is refused", async () => {
  const t = startBackend();
  const first = await createUserPage(t);
  const second = await createUserPage(t);
  const ticket = await seePage(t, first.slug);
  const otherTicket = await seePage(t, second.slug);
  const foreign = await chipIds(t, otherTicket, ["Python"]);
  expect(foreign).toHaveLength(1);

  await expect(t.mutation(api.looks.answer, answerWith(ticket, foreign))).rejects.toThrow(
    "belongs to another page",
  );
  expect(await t.query(api.results.siteTotal, {})).toBe(0);
});

test("a demo can be looked at again, a real page cannot", async () => {
  const t = startBackend();
  const demo = await createDemoPage(t);
  const user = await createUserPage(t);

  for (let round = 0; round < 2; round++) {
    const ticket = await seePage(t, demo.slug);
    await t.mutation(api.looks.answer, answerWith(ticket, []));
  }
  expect(await t.query(api.results.forDemo, { slug: demo.slug })).toMatchObject({ realCount: 2 });

  const ticket = await seePage(t, user.slug);
  await t.mutation(api.looks.answer, answerWith(ticket, []));
  await expect(beginLook(t, user.slug)).rejects.toThrow("One look per person");
});

test("starting again without answering replaces the old look", async () => {
  const t = startBackend();
  const { slug } = await createUserPage(t);
  const first = await seePage(t, slug);
  const second = await beginLook(t, slug);

  expect(second).not.toBe(first);
  expect(await t.query(api.looks.state, { ticket: first })).toBeNull();
  expect(await t.run(async (ctx) => (await ctx.db.query("looks").take(5)).length)).toBe(1);
});

test("page images are served to the owner and on demos only", async () => {
  const t = startBackend();
  const demo = await createDemoPage(t);
  const user = await createUserPage(t);
  const demoTicket = await seePage(t, demo.slug);
  const userTicket = await seePage(t, user.slug);
  await t.mutation(api.looks.answer, answerWith(userTicket, []));

  const status = async (parameters: string) => (await t.fetch(`/page?${parameters}`)).status;
  expect(await status(`owner=${user.ownerKey}`)).toBe(200);
  expect(await status(`demo=${demo.slug}`)).toBe(200);
  expect(await status(`demo=${user.slug}`)).toBe(404);
  expect(await status(`ticket=${userTicket}`)).toBe(404);
  expect(await status(`ticket=${demoTicket}`)).toBe(404);
  await t.mutation(api.looks.answer, answerWith(demoTicket, []));
  expect(await status(`ticket=${demoTicket}`)).toBe(200);
});

test("removing a page leaves nothing behind", async () => {
  const t = startBackend();
  const { slug, ownerKey } = await createUserPage(t);
  const ticket = await seePage(t, slug);
  await t.mutation(api.looks.answer, answerWith(ticket, []));

  const voice = await storeFile(t, "a voice note", "audio/webm");
  const film = await storeFile(t, "a film", "video/mp4");
  await t.run(async (ctx) => {
    const look = await ctx.db.query("looks").first();
    if (look === null) throw new Error("The look is missing.");
    const { resumeId } = look;
    await ctx.db.insert("voiceNotes", {
      lookId: look._id,
      storageId: voice,
      status: "transcribing",
    });
    await ctx.db.insert("verdicts", {
      resumeId,
      script: "One person saw your page.",
      status: "ready",
      videoStorageId: film,
    });
    // More than one batch of each, so that clearing has to reschedule itself.
    for (let count = 0; count < 60; count++) {
      await ctx.db.insert("looks", {
        resumeId,
        ticket: `ticket-${count}`,
        reviewerKey: `reviewer-${count}`,
        state: "closed",
        chipOrder: [],
      });
      await ctx.db.insert("answers", {
        resumeId,
        isSample: true,
        roleChoice: 0,
        recalledTermIds: [],
        tappedTermIds: [],
        glance: { x: 0.5, y: 0.5 },
        call: "no",
        score: 0,
      });
    }
  });

  await t.mutation(api.resumes.remove, { ownerKey });
  expect(await t.query(api.results.forOwner, { ownerKey })).toBeNull();
  expect(await t.query(api.resumes.forReview, { slug })).toBeNull();
  expect((await t.fetch(`/page?owner=${ownerKey}`)).status).toBe(404);
  await expect(beginLook(t, slug, "another-reviewer")).rejects.toThrow("no longer available");

  await t.finishAllScheduledFunctions(vi.runAllTimers);
  const left = await t.run(async (ctx) => ({
    resumes: (await ctx.db.query("resumes").take(5)).length,
    terms: (await ctx.db.query("terms").take(5)).length,
    looks: (await ctx.db.query("looks").take(5)).length,
    answers: (await ctx.db.query("answers").take(5)).length,
    voiceNotes: (await ctx.db.query("voiceNotes").take(5)).length,
    verdicts: (await ctx.db.query("verdicts").take(5)).length,
    files: (await ctx.db.system.query("_storage").take(5)).length,
  }));
  expect(left).toEqual({
    resumes: 0,
    terms: 0,
    looks: 0,
    answers: 0,
    voiceNotes: 0,
    verdicts: 0,
    files: 0,
  });
  expect(await t.query(api.results.siteTotal, {})).toBe(0);

  // Deleting twice is not an error.
  expect(await t.mutation(api.resumes.remove, { ownerKey })).toBeNull();
});

test("an upload that is too large or not a photo format is refused", async () => {
  const t = startBackend();
  const large = await storeFile(t, "x".repeat(400 * 1024 + 1), "image/webp");
  await expect(t.mutation(api.resumes.create, newPage(large))).rejects.toThrow("too large");
  const svg = await storeFile(t, "<svg/>", "image/svg+xml");
  await expect(t.mutation(api.resumes.create, newPage(svg))).rejects.toThrow("WebP, PNG or JPEG");
  expect(await t.run(async (ctx) => await ctx.db.query("resumes").first())).toBeNull();
});

test("the upload sweep deletes only files that belong to nothing", async () => {
  const t = startBackend();
  const { ownerKey } = await createUserPage(t);
  const demo = await createDemoPage(t);
  const orphan = await storeFile(t, "never saved", "image/webp");
  vi.setSystemTime(Date.now() + 3 * HOUR);
  const fresh = await storeFile(t, "being saved now", "image/webp");

  await t.mutation(internal.resumes.sweepUploads, {});

  const exists = async (id: Id<"_storage">) =>
    (await t.run(async (ctx) => await ctx.db.system.get("_storage", id))) !== null;
  expect(await exists(orphan)).toBe(false);
  expect(await exists(fresh)).toBe(true);
  expect((await t.fetch(`/page?owner=${ownerKey}`)).status).toBe(200);
  expect((await t.fetch(`/page?demo=${demo.slug}`)).status).toBe(200);
});

test("a page goes after 30 days, a demo stays", async () => {
  const t = startBackend();
  const { slug, ownerKey } = await createUserPage(t);
  const demo = await createDemoPage(t);
  vi.setSystemTime(Date.now() + 30 * DAY + MINUTE);

  await expect(beginLook(t, slug)).rejects.toThrow("no longer available");
  await t.mutation(internal.resumes.purgeExpired, {});
  await t.finishAllScheduledFunctions(vi.runAllTimers);

  expect(await t.query(api.results.forOwner, { ownerKey })).toBeNull();
  expect(await t.query(api.resumes.forReview, { slug: demo.slug })).not.toBeNull();
});

test("looks left unanswered for a day are cleared", async () => {
  const t = startBackend();
  const { slug } = await createUserPage(t);
  const answered = await seePage(t, slug, "reviewer-who-answers");
  await t.mutation(api.looks.answer, answerWith(answered, []));
  const abandoned = await seePage(t, slug, "reviewer-who-leaves");
  vi.setSystemTime(Date.now() + 25 * HOUR);

  await t.mutation(internal.looks.clearAbandoned, {});

  expect(await t.query(api.looks.state, { ticket: abandoned })).toBeNull();
  expect(await t.query(api.looks.state, { ticket: answered })).toMatchObject({ state: "answered" });
});
