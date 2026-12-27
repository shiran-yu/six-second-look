/// <reference types="vite/client" />
import aggregateTest from "@convex-dev/aggregate/test";
import rateLimiterTest from "@convex-dev/rate-limiter/test";
import { convexTest } from "convex-test";
import type { TestConvex } from "convex-test";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api, internal } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { RACE_KEY_START, ROBOT_REVIEWER_KEY } from "../../shared/robot.ts";
import schema from "../../convex/schema.ts";
import { demoPages } from "../../shared/demo/pages.ts";

const modules = import.meta.glob("../../convex/**/*.*s");

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const GUEST_KEY = "guest-key-of-the-page-owner";
const REVIEWER_KEY = "reviewer-key-of-one-person";
const PAGE_BYTES = "RIFF0000WEBPVP8L0000/AAAA the page image"; // starts like a WebP file of 322 by 1286 pixels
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

async function createVersion(
  t: Backend,
  previousKey: string,
  changes: Partial<ReturnType<typeof newPage>> & { postingId?: Id<"postings"> } = {},
): Promise<{ slug: string; ownerKey: string }> {
  const pageStorageId = await storeFile(t, PAGE_BYTES, "image/webp");
  return await t.mutation(api.resumes.create, { ...newPage(pageStorageId), ...changes, previousKey });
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

/** The look, and the first answer, which opens the other questions. */
async function seePage(
  t: Backend,
  slug: string,
  reviewerKey = REVIEWER_KEY,
  remembered = "",
): Promise<string> {
  const ticket = await openPage(t, slug, reviewerKey);
  await t.mutation(api.looks.recall, { ticket, remembered });
  return ticket;
}

/** Up to the first question, which stays unanswered. */
async function openPage(t: Backend, slug: string, reviewerKey = REVIEWER_KEY): Promise<string> {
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

function answerWith(ticket: string, tappedTermIds: Id<"terms">[]) {
  return {
    ticket,
    roleChoice: 0,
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
  });

  const ticket = await beginLook(t, slug);
  expect(await t.query(api.looks.state, { ticket })).toEqual({
    kind: "user",
    state: "ready",
    closesAt: null,
    remembered: null,
    hasSpoken: false,
  });
  expect(await t.query(api.looks.questions, { ticket })).toBeNull();

  const openedAt = Date.now();
  await t.fetch(`/glimpse?ticket=${ticket}`);
  const open = await t.query(api.looks.state, { ticket });
  expect(open?.state).toBe("open");
  // convex-test gives every transaction a later time, so the clock can be a few milliseconds on.
  expect(Math.round(((open?.closesAt ?? 0) - openedAt) / 100)).toBe(75);
  expect(await t.query(api.looks.questions, { ticket })).toBeNull();
  expect(await t.query(api.looks.reveal, { ticket })).toBeNull();

  await waitForClose(t);
  expect(await t.query(api.looks.questions, { ticket })).toBeNull();
  await expect(t.mutation(api.looks.answer, answerWith(ticket, []))).rejects.toThrow("first question");
  await t.mutation(api.looks.recall, { ticket, remembered: "a nurse" });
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
  const words = "They used Kubernetes and Python, I think";
  const ticket = await seePage(t, slug, REVIEWER_KEY, words);
  const tapped = await chipIds(t, ticket, ["Python", "Kotlin"]);
  expect(tapped).toHaveLength(2);

  // Copied from the list, too late: the first answer stays.
  await t.mutation(api.looks.recall, { ticket, remembered: "Terraform and PostgreSQL" });
  expect(await t.query(api.looks.state, { ticket })).toMatchObject({ remembered: words });

  const given = answerWith(ticket, tapped);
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
  expect(results).toMatchObject({ realCount: 1, sampleCount: 0 });
  expect(await t.query(api.results.lookingNow, { page: { ownerKey } })).toBe(0);
  expect(results?.terms.find((term) => term.label === "Python")).toMatchObject({
    shown: 1,
    tapped: 1,
    recalled: 1,
    remembered: 1, // one person, who did both
  });
  expect(results?.terms.find((term) => term.label === "Kubernetes")).toMatchObject({
    tapped: 0,
    recalled: 1,
    remembered: 1,
  });
  expect(results?.terms.find((term) => term.label === "Terraform")).toMatchObject({
    remembered: 0,
  });
});

test("an untested term counts for nothing until someone names it, and then is shown apart", async () => {
  const t = startBackend();
  const pageStorageId = await storeFile(t, PAGE_BYTES, "image/webp");
  const page = newPage(pageStorageId);
  const box = { x: 0.1, y: 0.9, width: 0.2, height: 0.02 };
  const { slug, ownerKey } = await t.mutation(api.resumes.create, {
    ...page,
    terms: [
      ...page.terms,
      { label: "Xero", kind: "extra", asked: true, box },
      { label: "Grafana", kind: "extra", asked: false },
    ],
  });
  const ticket = await seePage(t, slug, REVIEWER_KEY, "Python and Xero");
  const questions = await t.query(api.looks.questions, { ticket });
  expect(questions?.chips.map((chip) => chip.label).sort()).toEqual([...TARGETS, ...DECOYS].sort());

  // An untested term is not on the list, so it cannot be tapped.
  const extraId = await t.run(async (ctx) => {
    const terms = await ctx.db.query("terms").take(20);
    return terms.find((term) => term.label === "Xero")?._id;
  });
  if (extraId === undefined) throw new Error("The untested term is missing.");
  await expect(t.mutation(api.looks.answer, answerWith(ticket, [extraId]))).rejects.toThrow(
    "belongs to another page",
  );

  const tapped = await chipIds(t, ticket, ["Python"]);
  await t.mutation(api.looks.answer, answerWith(ticket, tapped));
  const reveal = await t.query(api.looks.reveal, { ticket });
  expect(reveal).toMatchObject({ targets: 4, hits: 1, falseAlarms: 0, score: 0.25 });
  // The one nobody named stays with the owner.
  expect(reveal?.terms.filter((term) => term.kind === "extra")).toMatchObject([
    { label: "Xero", asked: true, recalled: true, tapped: false, box },
  ]);
  const results = await t.query(api.results.forOwner, { ownerKey });
  expect(results?.terms.find((term) => term.label === "Xero")).toMatchObject({
    kind: "extra",
    asked: true,
    recalled: 1,
    shown: 1,
  });
  expect(results?.terms.find((term) => term.label === "Grafana")).toMatchObject({ recalled: 0 });
  expect(results?.summary.score).toBe(0.25);
});

test.each(demoPages)("$slug: an untested term is stored, and marked when it is named", async (page) => {
  const t = startBackend();
  const { slug } = page;
  const pageStorageId = await storeFile(t, page.svg, "image/svg+xml");
  await t.mutation(internal.seed.putPage, { slug, pageStorageId });
  const extra = page.terms.find((term) => term.kind === "extra");
  if (extra === undefined) throw new Error("This example has no untested term.");

  const ticket = await seePage(t, slug, REVIEWER_KEY, `Something with ${extra.label}`);
  const questions = await t.query(api.looks.questions, { ticket });
  expect(questions?.chips.map((chip) => chip.label)).not.toContain(extra.label);
  await t.mutation(api.looks.answer, answerWith(ticket, []));

  const reveal = await t.query(api.looks.reveal, { ticket });
  expect(reveal).toMatchObject({ targets: 7, hits: 0, score: 0 });
  expect(reveal?.terms.filter((term) => term.kind === "extra")).toMatchObject([
    { ...extra, recalled: true },
  ]);
});

test("one uploaded picture serves one page", async () => {
  const t = startBackend();
  const page = newPage(await storeFile(t, PAGE_BYTES, "image/webp"));
  await t.mutation(api.resumes.create, page);
  await expect(t.mutation(api.resumes.create, page)).rejects.toThrow("already used");
});

test("a page takes twelve untested terms and no more", async () => {
  const t = startBackend();
  const createWithExtras = async (count: number) => {
    const page = newPage(await storeFile(t, PAGE_BYTES, "image/webp"));
    const extras = Array.from({ length: count }, (_, index) => ({
      label: `Extra ${index}`,
      kind: "extra" as const,
      asked: false,
    }));
    return await t.mutation(api.resumes.create, { ...page, terms: [...page.terms, ...extras] });
  };
  await createWithExtras(12);
  await expect(createWithExtras(13)).rejects.toThrow("not complete");
});

test("a decoy named from memory is one false alarm, tapped as well or not", async () => {
  const t = startBackend();
  const { slug, ownerKey } = await createUserPage(t);
  for (const [reviewer, labels] of [
    ["reviewer-who-names", []],
    ["reviewer-who-names-and-taps", ["Kotlin"]],
  ] as const) {
    const ticket = await seePage(t, slug, reviewer, "Kotlin");
    const tapped = await chipIds(t, ticket, [...labels]);
    await t.mutation(api.looks.answer, answerWith(ticket, tapped));
    expect(await t.query(api.looks.reveal, { ticket })).toMatchObject({ hits: 0, falseAlarms: 1 });
  }
  const results = await t.query(api.results.forOwner, { ownerKey });
  expect(results?.terms.find((term) => term.label === "Kotlin")).toMatchObject({
    tapped: 1,
    recalled: 2,
    remembered: 2,
  });
});

test("a term named in part is stored and shown apart, and changes no score", async () => {
  const t = startBackend();
  const page = newPage(await storeFile(t, PAGE_BYTES, "image/webp"));
  const { slug, ownerKey } = await t.mutation(api.resumes.create, {
    ...page,
    terms: [
      ...page.terms,
      { label: "Month-end close", kind: "target", asked: true, box: { x: 0.1, y: 0.9, width: 0.2, height: 0.02 } },
      { label: "Balance sheet reconciliations", kind: "decoy", asked: false },
    ],
  });
  const words = "Python, something with month-end and balance sheets";
  const inPart = async (reviewer: string, labels: string[], bottom = 0.8) => {
    const ticket = await seePage(t, slug, reviewer, words);
    const tapped = await chipIds(t, ticket, labels);
    await t.mutation(api.looks.answer, { ...answerWith(ticket, tapped), onScreen: { top: 0, bottom } });
    const reveal = await t.query(api.looks.reveal, { ticket });
    return { ...reveal, inPart: reveal?.terms.filter((term) => term.partly).map((term) => term.label) };
  };
  expect(await inPart("reviewer-who-names-a-part", [])).toMatchObject({
    inPart: ["Month-end close"],
    hits: 1,
    falseAlarms: 0,
    score: 0.2,
  });
  expect(await inPart("reviewer-who-picks-it-too", ["Month-end close"], 1)).toMatchObject({ inPart: [], hits: 2 });

  const countsOf = async (label: string) =>
    (await t.query(api.results.forOwner, { ownerKey }))?.terms.find((term) => term.label === label);
  expect(await countsOf("Month-end close")).toMatchObject({ partly: 1, remembered: 1, notReached: 0 });
  expect(await countsOf("Balance sheet reconciliations")).toMatchObject({ partly: 0, remembered: 0 });

  // Answers from before this field was stored.
  await t.run(async (ctx) => {
    for (const { _id } of await ctx.db.query("answers").take(5)) await ctx.db.patch("answers", _id, { partlyTermIds: undefined });
  });
  expect(await countsOf("Month-end close")).toMatchObject({ partly: 0, remembered: 1, notReached: 1 });
});

test("a missed term that was never on screen is not reached, and the score stays the same", async () => {
  const t = startBackend();
  const { slug, ownerKey } = await createUserPage(t);
  // The four targets lie at 0.1, 0.3, 0.5 and 0.7 of the page.
  const ticket = await seePage(t, slug);
  const tapped = await chipIds(t, ticket, ["Python"]);
  await t.mutation(api.looks.answer, {
    ...answerWith(ticket, tapped),
    onScreen: { top: 0, bottom: 0.4 },
  });
  const reveal = await t.query(api.looks.reveal, { ticket });
  expect(reveal?.score).toBe(0.25);
  const notReached = reveal?.terms.filter((term) => !term.reached).map((term) => term.label);
  expect(notReached?.sort()).toEqual(["PostgreSQL", "Terraform"]);

  // Without the field nothing is called out of reach.
  const other = await seePage(t, slug, "reviewer-who-reloaded");
  await t.mutation(api.looks.answer, answerWith(other, []));
  const otherReveal = await t.query(api.looks.reveal, { ticket: other });
  expect(otherReveal?.terms.every((term) => term.reached)).toBe(true);

  const results = await t.query(api.results.forOwner, { ownerKey });
  const counts = Object.fromEntries(
    (results?.terms ?? []).map((term) => [term.label, term.notReached]),
  );
  expect(counts).toEqual({
    Python: 0,
    Kubernetes: 0,
    Terraform: 1,
    PostgreSQL: 1,
    Salesforce: 0,
    Kotlin: 0,
  });
});

test("a pick that was never on screen is a guess and is not kept, a named term is", async () => {
  const t = startBackend();
  const { slug, ownerKey } = await createUserPage(t);
  const ticket = await seePage(t, slug, "reviewer-who-guesses", "PostgreSQL");
  const tapped = await chipIds(t, ticket, ["Python", "Terraform", "Kotlin"]);
  await t.mutation(api.looks.answer, { ...answerWith(ticket, tapped), onScreen: { top: 0, bottom: 0.4 } });
  const reveal = await t.query(api.looks.reveal, { ticket });
  const picked = reveal?.terms.filter((term) => term.tapped).map((term) => term.label);
  expect(picked?.sort()).toEqual(["Kotlin", "Python"]); // an absent term has no place, so it still counts
  expect(reveal).toMatchObject({ hits: 2, falseAlarms: 1 });
  const results = await t.query(api.results.forOwner, { ownerKey });
  const terraform = results?.terms.find((term) => term.label === "Terraform");
  expect(terraform).toMatchObject({ tapped: 0, remembered: 0, notReached: 1 });
});

test("only its owner hears that somebody is at a real page", async () => {
  const t = startBackend();
  const { slug, ownerKey } = await createUserPage(t);
  const ticket = await beginLook(t, slug, "reviewer-at-the-page");
  await t.fetch(`/glimpse?ticket=${ticket}`);
  expect(await t.query(api.results.lookingNow, { page: { ownerKey } })).toBe(1);
  expect(await t.query(api.results.lookingNow, { page: { slug } })).toBe(0);
});

test.each([
  { top: -0.1, bottom: 0.5 },
  { top: 0, bottom: 1.1 },
  { top: 0.6, bottom: 0.4 },
])("an impossible part of the page is refused: %o", async (onScreen) => {
  const t = startBackend();
  const { slug } = await createUserPage(t);
  const ticket = await seePage(t, slug);
  await expect(
    t.mutation(api.looks.answer, { ...answerWith(ticket, []), onScreen }),
  ).rejects.toThrow("how far you scrolled");
});

test("a race for a page is not counted as somebody who is looking", async () => {
  const t = startBackend();
  const { slug } = await createDemoPage(t);
  const race = await beginLook(t, slug, `${RACE_KEY_START}0123`);
  await t.fetch(`/glimpse?ticket=${race}`);
  expect(await t.query(api.results.lookingNow, { page: { slug } })).toBe(0);
  await seePage(t, slug);
  expect((await t.fetch(`/glimpse?ticket=${race}`)).status).toBe(410);
});

test("the test robot sees its own reveal on an example, and nobody else sees its answer", async () => {
  const t = startBackend();
  const { slug } = await createDemoPage(t);
  const person = await seePage(t, slug);
  await t.mutation(api.looks.answer, answerWith(person, []));

  const ticket = await beginLook(t, slug, ROBOT_REVIEWER_KEY);
  await t.fetch(`/glimpse?ticket=${ticket}`);
  expect(await t.query(api.results.lookingNow, { page: { slug } })).toBe(0);
  await waitForClose(t);
  await t.mutation(api.looks.recall, { ticket, remembered: "" });
  const tapped = await chipIds(t, ticket, ["Python"]);
  await t.mutation(api.looks.answer, answerWith(ticket, tapped));

  expect(await t.query(api.looks.reveal, { ticket })).toMatchObject({ hits: 1 });
  const results = await t.query(api.results.forDemo, { slug });
  expect(results).toMatchObject({ realCount: 1, summary: { realCount: 1 } });
  expect(results?.answers).toHaveLength(1);
  expect(results?.terms.find((term) => term.label === "Python")).toMatchObject({
    shown: 1,
    tapped: 0,
  });
});

test("the owner can clear the real answers on examples, and samples and user pages stay", async () => {
  const t = startBackend();
  const demo = await createDemoPage(t);
  const user = await createUserPage(t);
  const insertAnswer = async (isSample: boolean, reviewer?: string) => {
    await t.run(async (ctx) => {
      const resume = await ctx.db
        .query("resumes")
        .withIndex("by_slug", (q) => q.eq("slug", demo.slug))
        .unique();
      if (resume === null) throw new Error("The example is missing.");
      const lookId =
        reviewer === undefined
          ? undefined
          : await ctx.db.insert("looks", {
              resumeId: resume._id,
              ticket: `ticket-of-${reviewer}`,
              reviewerKey: reviewer,
              state: "answered",
              chipOrder: [],
            });
      await ctx.db.insert("answers", {
        resumeId: resume._id,
        ...(lookId === undefined ? {} : { lookId }),
        isSample,
        roleChoice: 0,
        recalledTermIds: [],
        tappedTermIds: [],
        glance: { x: 0.5, y: 0.5 },
        call: "no",
        score: 0,
      });
    });
  };
  await insertAnswer(true);
  await insertAnswer(true);
  // More than one batch, and one that went through the count.
  for (let count = 0; count < 30; count++) await insertAnswer(false, `reviewer-${count}`);
  for (const slug of [demo.slug, user.slug]) {
    const ticket = await seePage(t, slug);
    await t.mutation(api.looks.answer, answerWith(ticket, []));
  }
  expect(await t.query(api.results.forDemo, { slug: demo.slug })).toMatchObject({ realCount: 1 });

  const realAnswers = () => t.run(async (ctx) =>
    (await ctx.db.query("answers").take(50)).filter((answer) => !answer.isSample).length,
  );
  const before = await realAnswers();
  await t.mutation(internal.seed.clearRealAnswers, { reviewerKey: "reviewer-0" });
  expect(await realAnswers()).toBe(before - 1);
  await t.mutation(internal.seed.clearRealAnswers, {});
  await t.finishAllScheduledFunctions(vi.runAllTimers);

  expect(await t.query(api.results.forDemo, { slug: demo.slug })).toMatchObject({
    realCount: 0,
    sampleCount: 2,
    summary: { realCount: 0 },
  });
  expect(await t.query(api.results.forOwner, { ownerKey: user.ownerKey })).toMatchObject({
    realCount: 1,
  });
  // Only the look on the user page is left.
  expect(await t.run(async (ctx) => (await ctx.db.query("looks").take(5)).length)).toBe(1);
});

test("the owner reads the reviewer's words; a demo never stores them", async () => {
  const t = startBackend();
  const user = await createUserPage(t);
  const demo = await createDemoPage(t);
  const words = "Python, and something about my neighbour";
  const wordless = await seePage(t, user.slug, "reviewer-without-words");
  await t.mutation(api.looks.answer, answerWith(wordless, []));
  for (const slug of [user.slug, demo.slug]) {
    const ticket = await seePage(t, slug, REVIEWER_KEY, words);
    await t.mutation(api.looks.answer, answerWith(ticket, []));
  }
  const looks = await t.run(async (ctx) => await ctx.db.query("looks").take(5));
  expect(looks.map((look) => look.remembered)).toEqual([undefined, undefined, undefined]);

  const forOwner = await t.query(api.results.forOwner, { ownerKey: user.ownerKey });
  expect(forOwner?.answers.map((answer) => answer.words)).toEqual([words, null]);
  const forDemo = await t.query(api.results.forDemo, { slug: demo.slug });
  expect(forDemo?.answers.map((answer) => answer.words)).toEqual([null]);
  expect(forDemo?.terms.find((term) => term.label === "Python")).toMatchObject({ recalled: 1 });
  const stored = await t.run(async (ctx) => await ctx.db.query("answers").take(5));
  expect(stored.filter((answer) => answer.remembered !== undefined)).toHaveLength(1);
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
  const results = await t.query(api.results.forOwner, { ownerKey: first.ownerKey });
  expect(results).toMatchObject({ realCount: 0 });
});

test("a demo can be looked at again and counts one person, a real page cannot", async () => {
  const t = startBackend();
  const demo = await createDemoPage(t);
  const user = await createUserPage(t);

  const other = await seePage(t, demo.slug, "another-reviewer");
  await t.mutation(api.looks.answer, answerWith(other, []));
  for (const call of ["yes", "no"] as const) {
    const ticket = await seePage(t, demo.slug);
    await t.mutation(api.looks.answer, { ...answerWith(ticket, []), call });
  }
  const results = await t.query(api.results.forDemo, { slug: demo.slug });
  expect(results).toMatchObject({ realCount: 2, summary: { realCount: 2 } });
  expect(results?.answers.map((answer) => answer.call)).toEqual(["no", "yes"]);

  const ticket = await seePage(t, user.slug);
  await t.mutation(api.looks.answer, answerWith(ticket, []));
  await expect(beginLook(t, user.slug)).rejects.toThrow("One look per person");
});

test("starting again without answering replaces the old look", async () => {
  const t = startBackend();
  const { slug } = await createUserPage(t);
  const first = await openPage(t, slug);
  const second = await beginLook(t, slug);

  expect(second).not.toBe(first);
  expect(await t.query(api.looks.state, { ticket: first })).toBeNull();
  expect(await t.run(async (ctx) => (await ctx.db.query("looks").take(5)).length)).toBe(1);
});

test("no second look at a real page once the first answer is in", async () => {
  const t = startBackend();
  const { slug } = await createUserPage(t);
  const ticket = await seePage(t, slug);
  expect(await t.query(api.looks.questions, { ticket })).not.toBeNull();
  await expect(beginLook(t, slug)).rejects.toThrow("One look per person");
  await t.mutation(api.looks.answer, answerWith(ticket, []));
});

test("a look that ended over a minute ago cannot be started again on a real page", async () => {
  const t = startBackend();
  const user = await createUserPage(t);
  const demo = await createDemoPage(t);
  const ticket = await seePage(t, user.slug);
  await seePage(t, demo.slug);

  vi.advanceTimersByTime(2 * MINUTE);
  await expect(beginLook(t, user.slug)).rejects.toThrow("One look per person");
  await beginLook(t, demo.slug);

  // The first look can still be answered.
  await t.mutation(api.looks.answer, answerWith(ticket, []));
  expect(await t.query(api.looks.state, { ticket })).toMatchObject({ state: "answered" });
});

test.each([1, 2])("a real page gives one more try and no other, begun %i times", async (begins) => {
  const t = startBackend();
  const { slug } = await createUserPage(t);
  await openPage(t, slug);
  let ticket = "";
  for (let count = 0; count < begins; count++) ticket = await beginLook(t, slug);

  expect((await t.fetch(`/glimpse?ticket=${ticket}`)).status).toBe(200);
  await expect(beginLook(t, slug)).rejects.toThrow("One look per person");
  expect(await t.query(api.looks.state, { ticket })).toMatchObject({ state: "open" });
});

test("whoever has reached the first question of a real page gets no second try", async () => {
  const t = startBackend();
  const { slug } = await createUserPage(t);
  const ticket = await openPage(t, slug);
  await t.mutation(api.live.write, { ticket, words: "" }); // the browser sends this as the question opens
  await expect(beginLook(t, slug)).rejects.toThrow("One look per person");
  expect(await t.query(api.looks.state, { ticket })).toMatchObject({ state: "closed" });
});

test("a key longer than a browser makes is refused before it is stored", async () => {
  const t = startBackend();
  const { slug } = await createUserPage(t);
  const long = "k".repeat(65);
  await expect(beginLook(t, slug, long)).rejects.toThrow("Reload the page");
  const pageStorageId = await storeFile(t, PAGE_BYTES, "image/webp");
  await expect(
    t.mutation(api.resumes.create, { ...newPage(pageStorageId), guestKey: long }),
  ).rejects.toThrow("Reload the page");
  const response = await t.fetch(`/upload?guestKey=${long}`, {
    method: "POST",
    headers: { "Content-Type": "image/webp" },
    body: PAGE_BYTES,
  });
  expect(response.status).toBe(400);
  expect(await t.run(async (ctx) => await ctx.db.query("looks").first())).toBeNull();
});

test("new keys do not get one address past its limit, and others are not locked out", async () => {
  const t = startBackend();
  const { slug } = await createDemoPage(t);
  const script = t.withRequestMetadata({ ip: "203.0.113.7" });
  const begin = (from: Pick<Backend, "mutation">, reviewerKey: string) =>
    from.mutation(api.looks.begin, { slug, reviewerKey });

  for (let count = 0; count < 120; count++) await begin(script, `invented-${count}`);
  await expect(begin(script, "invented-again")).rejects.toThrow("a lot of tries");
  await begin(t.withRequestMetadata({ ip: "203.0.113.8" }), "somebody-else");

  // One IPv6 network is one caller.
  for (let count = 0; count < 120; count++) {
    await begin(t.withRequestMetadata({ ip: `2001:db8:1:2:${count}::1` }), `invented-${count}`);
  }
  await expect(
    begin(t.withRequestMetadata({ ip: "2001:db8:1:2:ffff::1" }), "invented-again"),
  ).rejects.toThrow("a lot of tries");

  // Also when its address is written in the short form.
  const short = t.withRequestMetadata({ ip: "2001:db8::5" });
  for (let count = 0; count < 120; count++) await begin(short, `invented-${count}`);
  await expect(
    begin(t.withRequestMetadata({ ip: "2001:db8::6" }), "invented-again"),
  ).rejects.toThrow("a lot of tries");

  await t.mutation(internal.limits.forgetCallers, {});
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  await begin(script, "the-next-day");
});

test("an upload is stored when it is a small photo, and refused in words when not", async () => {
  const t = startBackend();
  const upload = (type: string, body: string | Uint8Array<ArrayBuffer>) =>
    t.fetch(`/upload?guestKey=${GUEST_KEY}`, {
      method: "POST",
      headers: { "Content-Type": type },
      body,
    });

  const stored = await upload("image/webp", PAGE_BYTES);
  expect(stored.status).toBe(200);
  const { storageId } = (await stored.json()) as { storageId: Id<"_storage"> };
  const { ownerKey } = await t.mutation(api.resumes.create, newPage(storageId));
  const results = await t.query(api.results.forOwner, { ownerKey });
  expect(results?.imageUrl).toMatch(/^https:/);

  const refused = [
    { response: await upload("image/svg+xml", "<svg/>"), error: "WebP, PNG or JPEG" },
    { response: await upload("image/webp", "x".repeat(400 * 1024 + 1)), error: "too large" },
    { response: await upload("image/webp", ""), error: "empty" },
    { response: await upload("image/png", "<script>"), error: "WebP, PNG or JPEG" },
    { response: await upload("image/webp", "RIFF0000WAVE a sound"), error: "WebP, PNG or JPEG" },
    { response: await upload("image/webp", "RIFF0000WEBP and no size"), error: "WebP, PNG or JPEG" },
    { response: await upload("image/webp", "RIFF0000WEBPVP8L0000/zzzz"), error: "too large" },
  ];
  for (const { response, error } of refused) {
    expect(response.status).toBe(400);
    expect(((await response.json()) as { error: string }).error).toContain(error);
  }
  expect(await t.run(async (ctx) => await ctx.db.system.query("_storage").take(5))).toHaveLength(1);

  const asked = await t.fetch("/upload", { method: "OPTIONS" });
  expect(asked.status).toBe(204);
  expect(asked.headers.get("Access-Control-Allow-Headers")).toBe("Content-Type");
});

test("page images are served on demos only, and to the owner by address", async () => {
  const t = startBackend();
  const demo = await createDemoPage(t);
  const user = await createUserPage(t);
  const demoTicket = await seePage(t, demo.slug);
  const userTicket = await seePage(t, user.slug);
  await t.mutation(api.looks.answer, answerWith(userTicket, []));

  const status = async (parameters: string) => (await t.fetch(`/page?${parameters}`)).status;
  expect(await status(`owner=${user.ownerKey}`)).toBe(404);
  const forOwner = await t.query(api.results.forOwner, { ownerKey: user.ownerKey });
  expect(forOwner?.imageUrl).toMatch(/^https:/);
  expect(forOwner?.imageUrl).not.toContain(user.ownerKey);
  expect(await t.query(api.results.forDemo, { slug: demo.slug })).toMatchObject({ imageUrl: null });
  expect(await status(`demo=${demo.slug}`)).toBe(200);
  expect(await status(`demo=${user.slug}`)).toBe(404);
  expect(await status(`ticket=${userTicket}`)).toBe(404);
  expect(await status(`ticket=${demoTicket}`)).toBe(404);
  await t.mutation(api.looks.answer, answerWith(demoTicket, []));
  expect(await status(`ticket=${demoTicket}`)).toBe(404); // a ticket is good for one look, never for more
});

test("removing a page leaves nothing behind", async () => {
  const t = startBackend();
  const { slug, ownerKey } = await createUserPage(t);
  const ticket = await seePage(t, slug);
  await t.mutation(api.looks.answer, answerWith(ticket, []));

  await t.run(async (ctx) => {
    const look = await ctx.db.query("looks").first();
    if (look === null) throw new Error("The look is missing.");
    const { resumeId } = look;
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
  await expect(beginLook(t, slug, "another-reviewer")).rejects.toThrow("no longer available");

  await t.finishAllScheduledFunctions(vi.runAllTimers);
  const left = await t.run(async (ctx) => ({
    resumes: (await ctx.db.query("resumes").take(5)).length,
    terms: (await ctx.db.query("terms").take(5)).length,
    looks: (await ctx.db.query("looks").take(5)).length,
    answers: (await ctx.db.query("answers").take(5)).length,
    files: (await ctx.db.system.query("_storage").take(5)).length,
  }));
  expect(left).toEqual({
    resumes: 0,
    terms: 0,
    looks: 0,
    answers: 0,
    files: 0,
  });

  // Deleting twice is not an error.
  expect(await t.mutation(api.resumes.remove, { ownerKey })).toBeNull();
});

test("a pasted posting goes with its last page, one read from a link stays", async () => {
  const t = startBackend();
  const insertPosting = (source: "pasted" | "jsonld") =>
    t.run(
      async (ctx) =>
        await ctx.db.insert("postings", {
          urlKey: source,
          status: "ready",
          source,
          employer: "Fictional Freight",
          terms: ["Python"],
          fetchedAt: Date.now(),
        }),
    );
  const createWith = async (postingId: Id<"postings">) => {
    const pageStorageId = await storeFile(t, PAGE_BYTES, "image/webp");
    return await t.mutation(api.resumes.create, { ...newPage(pageStorageId), postingId });
  };
  const isKept = async (postingId: Id<"postings">) =>
    (await t.query(api.postings.get, { postingId })) !== null;

  const pasted = await insertPosting("pasted");
  const linked = await insertPosting("jsonld");
  const first = await createWith(pasted);
  const second = await createWith(pasted);
  const third = await createWith(linked);

  await t.mutation(api.resumes.remove, { ownerKey: first.ownerKey });
  expect(await isKept(pasted)).toBe(true);
  await t.mutation(api.resumes.remove, { ownerKey: second.ownerKey });
  expect(await isKept(pasted)).toBe(false);
  await t.mutation(api.resumes.remove, { ownerKey: third.ownerKey });
  expect(await isKept(linked)).toBe(true);
});

test("a pasted posting that no page uses goes after a day", async () => {
  const t = startBackend();
  const paste = async () =>
    await t.mutation(api.postings.paste, {
      guestKey: GUEST_KEY,
      text: "Platform Engineer\n\nRequirements:\nKubernetes\nTerraform",
    });
  const unused = await paste();
  const used = await paste();
  const pageStorageId = await storeFile(t, PAGE_BYTES, "image/webp");
  await t.mutation(api.resumes.create, { ...newPage(pageStorageId), ...used });

  vi.advanceTimersByTime(23 * HOUR);
  await t.finishInProgressScheduledFunctions();
  expect(await t.query(api.postings.get, unused)).not.toBeNull();
  vi.advanceTimersByTime(2 * HOUR);
  await t.finishInProgressScheduledFunctions();
  expect(await t.query(api.postings.get, unused)).toBeNull();
  expect(await t.query(api.postings.get, used)).not.toBeNull();
});

test("a pasted posting outlives the daily cleanup while a later version uses it", async () => {
  const t = startBackend();
  const { postingId } = await t.mutation(api.postings.paste, {
    guestKey: GUEST_KEY,
    text: "Platform Engineer\n\nRequirements:\nKubernetes\nTerraform",
  });
  const pageStorageId = await storeFile(t, PAGE_BYTES, "image/webp");
  const first = await t.mutation(api.resumes.create, { ...newPage(pageStorageId), postingId });
  vi.setSystemTime(Date.now() + 29 * DAY);
  const second = await createVersion(t, first.ownerKey, { postingId });
  vi.setSystemTime(Date.now() + 12 * DAY);

  await t.mutation(internal.resumes.clearOldPostings, {});
  expect(await t.query(api.results.forOwner, { ownerKey: second.ownerKey })).toMatchObject({
    posting: { title: "Platform Engineer" },
  });
});

test("a page made from an unsuitable file is refused", async () => {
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
  await t.run(async (ctx) => {
    // More than one batch.
    for (let count = 0; count < 250; count++) {
      await ctx.storage.store(new Blob([`tiny ${count}`], { type: "image/webp" }));
    }
  });
  const orphan = await storeFile(t, "never saved", "image/webp");
  vi.setSystemTime(Date.now() + 2 * DAY); // an earlier sweep may have failed
  const fresh = await storeFile(t, "being saved now", "image/webp");

  await t.mutation(internal.resumes.sweepUploads, {});
  await t.finishAllScheduledFunctions(vi.runAllTimers);

  const exists = async (id: Id<"_storage">) =>
    (await t.run(async (ctx) => await ctx.db.system.get("_storage", id))) !== null;
  expect(await exists(orphan)).toBe(false);
  expect(await exists(fresh)).toBe(true);
  const left = await t.run(async (ctx) => await ctx.db.system.query("_storage").take(300));
  expect(left).toHaveLength(3);
  const results = await t.query(api.results.forOwner, { ownerKey });
  expect(results?.imageUrl).toMatch(/^https:/);
  expect((await t.fetch(`/page?demo=${demo.slug}`)).status).toBe(200);
});

const SAW_EARLIER = "You saw an earlier version of this page";

test("a new version takes over the test, and links only with the key of the version before", async () => {
  const t = startBackend();
  const { slug, ownerKey } = await createUserPage(t);
  const demo = await createDemoPage(t);

  expect(await t.query(api.resumes.forNextVersion, { ownerKey })).toEqual({
    postingId: null,
    roleTitle: "Platform Engineer",
    roleOptions: ["Platform Engineer", "Data Analyst", "Nurse", "Accountant"],
    terms: [
      ...TARGETS.map((label) => ({ label, kind: "target" })),
      ...DECOYS.map((label) => ({ label, kind: "decoy" })),
    ],
    missingTerms: ["Rust"],
    expiresAt: Date.now() + 30 * DAY,
  });
  for (const wrongKey of ["not-a-key", slug, demo.ownerKey]) {
    expect(await t.query(api.resumes.forNextVersion, { ownerKey: wrongKey })).toBeNull();
    await expect(createVersion(t, wrongKey)).rejects.toThrow("no longer stored");
  }

  const next = await createVersion(t, ownerKey);
  const results = await t.query(api.results.forOwner, { ownerKey: next.ownerKey });
  expect(results?.comparison).toMatchObject({ before: { answered: 0, realCount: 0 }, isSameJob: true });
  // Neither page gives away the key of the other.
  expect(JSON.stringify(results)).not.toContain(ownerKey);
  const before = await t.query(api.results.forOwner, { ownerKey });
  expect(before?.comparison).toBeNull();
  expect(JSON.stringify(before)).not.toContain(next.ownerKey);
});

test("the comparison counts both versions and follows new answers", async () => {
  const t = startBackend();
  const first = await createUserPage(t);
  const [python, , ...others] = newPage(await storeFile(t, PAGE_BYTES, "image/webp")).terms;
  // Kubernetes makes room for Salesforce, which was absent before.
  const box = { x: 0.1, y: 0.3, width: 0.2, height: 0.02 };
  const salesforce = { label: "Salesforce", kind: "target" as const, asked: false, box };
  const terms = [python!, salesforce, ...others.filter((term) => term.label !== "Salesforce")];
  const second = await createVersion(t, first.ownerKey, { terms });
  const answerAs = async (slug: string, reviewer: string, labels: string[]) => {
    const ticket = await seePage(t, slug, reviewer);
    await t.mutation(api.looks.answer, answerWith(ticket, await chipIds(t, ticket, labels)));
  };
  const comparison = async (ownerKey = second.ownerKey) => {
    const results = await t.query(api.results.forOwner, { ownerKey });
    if (results === null || results.comparison === null || results.comparison === "deleted") {
      throw new Error("expected a comparison");
    }
    return results.comparison;
  };
  const tally = (
    label: string,
    kind: "target" | "decoy",
    remembered: number,
    place: typeof box | null = null,
  ) => ({ label, kind, remembered, box: place });

  await answerAs(first.slug, "reviewer-one", ["Kubernetes", "Salesforce"]);
  await answerAs(second.slug, "reviewer-two", ["Python", "Salesforce"]);
  // Counts, and places of remembered terms: no score of the version before, and nobody's words.
  expect(await comparison()).toEqual({
    before: {
      answered: 1,
      realCount: 1,
      roleCorrectCount: 1,
      callYesCount: 1,
      pageWidth: 1240,
      pageHeight: 1754,
    },
    isSameJob: true,
    expiresAt: expect.any(Number),
    terms: [
      { before: tally("Python", "target", 0), now: tally("Python", "target", 1, { ...box, y: 0.1 }) },
      { before: tally("Salesforce", "decoy", 1), now: tally("Salesforce", "target", 1, box) },
      { before: tally("Terraform", "target", 0), now: tally("Terraform", "target", 0) },
      { before: tally("PostgreSQL", "target", 0), now: tally("PostgreSQL", "target", 0) },
      { before: tally("Kotlin", "decoy", 0), now: tally("Kotlin", "decoy", 0) },
      { before: tally("Kubernetes", "target", 1, { ...box, y: 0.1 + 0.2 }), now: null },
    ],
  });

  await answerAs(first.slug, "reviewer-three", ["Python"]);
  const later = await comparison();
  expect(later.before).toMatchObject({ answered: 2, realCount: 2 });
  expect(later.terms[0]).toMatchObject({ before: { remembered: 1 }, now: { remembered: 1 } });

  // A third version is compared with the second, not with the first. This one is for another job.
  const third = await createVersion(t, second.ownerKey, { roleAnswer: 1 });
  expect(await comparison(third.ownerKey)).toMatchObject({
    before: { answered: 1 },
    isSameJob: false,
  });
});

test("the comparison gives places, and not the image, key or words of the version before", async () => {
  const t = startBackend();
  const first = await createUserPage(t);
  // Another picture, because the address of a stored file here depends on what is in it.
  const pageStorageId = await storeFile(t, `${PAGE_BYTES} changed`, "image/webp");
  const second = await createVersion(t, first.ownerKey, { pageStorageId });
  const words = "Something with Python and a blue heading";
  const ticket = await seePage(t, first.slug, REVIEWER_KEY, words);
  await t.mutation(api.looks.answer, answerWith(ticket, []));

  const before = await t.query(api.results.forOwner, { ownerKey: first.ownerKey });
  expect(before?.answers[0]?.words).toBe(words);
  const results = await t.query(api.results.forOwner, { ownerKey: second.ownerKey });
  expect(results?.comparison).toMatchObject({
    before: { realCount: 1, pageWidth: 1240, pageHeight: 1754 },
    terms: expect.arrayContaining([
      {
        before: { label: "Python", kind: "target", remembered: 1, box: expect.any(Object) },
        now: expect.anything(),
      },
      // Nobody remembered this one, so its place stays out.
      {
        before: { label: "Terraform", kind: "target", remembered: 0, box: null },
        now: expect.anything(),
      },
    ]),
  });
  const sent = JSON.stringify(results);
  const stored = await t.run(async (ctx) => {
    const page = await ctx.db
      .query("resumes")
      .withIndex("by_ownerKey", (q) => q.eq("ownerKey", first.ownerKey))
      .unique();
    if (page === null) throw new Error("expected the version before");
    return page;
  });
  const { pageStorageId: image, blurDataUrl } = stored;
  for (const kept of [first.ownerKey, first.slug, words, before?.imageUrl, image, blurDataUrl]) {
    expect(kept).toBeTruthy();
    expect(sent).not.toContain(kept);
  }
});

test("someone who saw one of the ten versions before is refused", async () => {
  const t = startBackend();
  const first = await createUserPage(t);
  const second = await createVersion(t, first.ownerKey);
  const third = await createVersion(t, second.ownerKey);
  await seePage(t, first.slug, "reviewer-of-the-first");
  await beginLook(t, first.slug, "reviewer-who-turned-back");

  for (const { slug } of [second, third]) {
    await expect(beginLook(t, slug, "reviewer-of-the-first")).rejects.toThrow(SAW_EARLIER);
    // This one pressed the button, but the page never opened.
    await beginLook(t, slug, "reviewer-who-turned-back");
  }

  // The version between them can go without letting anyone back in.
  await t.mutation(api.resumes.remove, { ownerKey: second.ownerKey });
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  await expect(beginLook(t, third.slug, "reviewer-of-the-first")).rejects.toThrow(SAW_EARLIER);
});

test("deleting one version leaves the other working, without the comparison", async () => {
  const t = startBackend();
  const first = await createUserPage(t);
  const second = await createVersion(t, first.ownerKey);
  const third = await createVersion(t, second.ownerKey);

  await t.mutation(api.resumes.remove, { ownerKey: third.ownerKey });
  await t.mutation(api.resumes.remove, { ownerKey: first.ownerKey });
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  const left = await t.query(api.results.forOwner, { ownerKey: second.ownerKey });
  expect(left).toMatchObject({ slug: second.slug, comparison: "deleted" });
  await seePage(t, second.slug);
  await expect(createVersion(t, first.ownerKey)).rejects.toThrow("no longer stored");
});

test("a page goes after 30 days, a demo stays", async () => {
  const t = startBackend();
  const { slug, ownerKey } = await createUserPage(t);
  const demo = await createDemoPage(t);
  vi.setSystemTime(Date.now() + 30 * DAY + MINUTE);

  await expect(beginLook(t, slug)).rejects.toThrow("no longer available");
  expect(await t.query(api.resumes.forReview, { slug })).toBeNull(); // before the purge has run
  await t.mutation(internal.resumes.purgeExpired, {});
  await t.finishAllScheduledFunctions(vi.runAllTimers);

  expect(await t.query(api.results.forOwner, { ownerKey })).toBeNull();
  expect(await t.query(api.resumes.forReview, { slug: demo.slug })).not.toBeNull();
});

test("looks left unanswered for a day are cleared, without giving anyone a second look", async () => {
  const t = startBackend();
  const { slug } = await createUserPage(t);
  const demo = await createDemoPage(t);
  const answered = await seePage(t, slug, "reviewer-who-answers");
  await t.mutation(api.looks.answer, answerWith(answered, []));
  const neverOpened = await beginLook(t, slug, "reviewer-who-turns-back");
  const abandoned = await seePage(t, slug, "reviewer-who-leaves", "a nurse");
  const abandonedDemo = await seePage(t, demo.slug, "reviewer-who-leaves");
  await openPage(t, slug, "reviewer-who-tries-again");
  const retry = await beginLook(t, slug, "reviewer-who-tries-again");
  vi.setSystemTime(Date.now() + 25 * HOUR);

  await t.mutation(internal.looks.clearAbandoned, {});

  expect(await t.query(api.looks.state, { ticket: neverOpened })).toBeNull();
  expect(await t.query(api.looks.state, { ticket: abandonedDemo })).toBeNull();
  expect(await t.query(api.looks.state, { ticket: answered })).toMatchObject({ state: "answered" });
  await expect(beginLook(t, slug, "reviewer-who-leaves")).rejects.toThrow("One look per person");
  expect(await t.query(api.looks.state, { ticket: abandoned })).toMatchObject({
    state: "closed",
    remembered: null, // the words do not outlive the day
  });
  expect(await t.query(api.looks.state, { ticket: retry })).toMatchObject({ state: "ready" });
});

test("reveal returns opening and closing times on demos only, and never leaks them on user pages", async () => {
  const t = startBackend();
  const demo = await createDemoPage(t);
  const user = await createUserPage(t);

  const demoTicket = await seePage(t, demo.slug, "demo-reviewer");
  await t.mutation(api.looks.answer, answerWith(demoTicket, []));
  const demoReveal = await t.query(api.looks.reveal, { ticket: demoTicket });
  expect(demoReveal?.openedAt).toEqual(expect.any(Number));
  expect(demoReveal?.closesAt).toEqual(expect.any(Number));
  expect((demoReveal?.closesAt ?? 0) - (demoReveal?.openedAt ?? 0)).toBeGreaterThanOrEqual(6_000);
  expect(JSON.stringify(demoReveal)).not.toContain(demoTicket);

  const userTicket = await seePage(t, user.slug, "user-reviewer");
  await t.mutation(api.looks.answer, answerWith(userTicket, []));
  const userReveal = await t.query(api.looks.reveal, { ticket: userTicket });
  expect(userReveal).toMatchObject({ kind: "user", openedAt: null, closesAt: null });
  expect(JSON.stringify(userReveal)).not.toContain(userTicket);
});

test("results fold uses real non-sample answers with scroll data and ignores samples and robot runs", async () => {
  const t = startBackend();
  const demo = await createDemoPage(t);
  const user = await createUserPage(t);

  // Sample answers with onScreen data must never affect fold.
  await t.run(async (ctx) => {
    const resume = await ctx.db
      .query("resumes")
      .withIndex("by_slug", (q) => q.eq("slug", demo.slug))
      .unique();
    if (resume === null) throw new Error("The example is missing.");
    for (const bottom of [0.2, 0.3, 0.4]) {
      await ctx.db.insert("answers", {
        resumeId: resume._id,
        isSample: true,
        roleChoice: 0,
        recalledTermIds: [],
        tappedTermIds: [],
        glance: { x: 0.5, y: 0.5 },
        call: "no",
        score: 0,
        onScreen: { top: 0, bottom },
      });
    }
  });
  expect((await t.query(api.results.forDemo, { slug: demo.slug }))?.fold).toBeNull();

  // A robot answer with onScreen must also stay excluded from demo fold.
  const robotTicket = await seePage(t, demo.slug, ROBOT_REVIEWER_KEY);
  await t.mutation(api.looks.answer, { ...answerWith(robotTicket, []), onScreen: { top: 0, bottom: 0.25 } });
  expect((await t.query(api.results.forDemo, { slug: demo.slug }))?.fold).toBeNull();

  // Real answers with and without onScreen on both demo and user pages.
  for (const [slug, ownerKey] of [
    [demo.slug, null],
    [user.slug, user.ownerKey],
  ] as const) {
    const withoutScroll = await seePage(t, slug, "reviewer-no-scroll");
    await t.mutation(api.looks.answer, answerWith(withoutScroll, []));
    for (const [index, bottom] of [0.55, 0.72, 0.99].entries()) {
      const ticket = await seePage(t, slug, `reviewer-scroll-${index}`);
      await t.mutation(api.looks.answer, { ...answerWith(ticket, []), onScreen: { top: 0, bottom } });
    }
    const results =
      ownerKey === null
        ? await t.query(api.results.forDemo, { slug })
        : await t.query(api.results.forOwner, { ownerKey });
    expect(results?.fold).toEqual({
      medianBottom: 0.72,
      reachedEndCount: 1,
      measuredCount: 3,
    });
  }
});
