/// <reference types="vite/client" />
import aggregateTest from "@convex-dev/aggregate/test";
import rateLimiterTest from "@convex-dev/rate-limiter/test";
import { convexTest } from "convex-test";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api } from "../../convex/_generated/api";
import schema from "../../convex/schema.ts";
import { demoPages } from "../../shared/demo/pages.ts";

const modules = import.meta.glob("../../convex/**/*.*s");
const TICKET = "ticket-of-the-look";
const OWNER = "owner-key";

type State = "open" | "closed" | "answered";

async function startWithLook(options: { kind?: "user" | "demo"; state?: State; slug?: string } = {}) {
  const t = convexTest(schema, modules);
  aggregateTest.register(t);
  rateLimiterTest.register(t);
  await t.run(async (ctx) => {
    const resumeId = await ctx.db.insert("resumes", {
      kind: options.kind ?? "user",
      slug: options.slug ?? "slug",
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
    await ctx.db.insert("looks", {
      resumeId,
      ticket: TICKET,
      reviewerKey: "reviewer",
      state: options.state ?? "closed",
      chipOrder: [],
      closesAt: Date.now(),
    });
  });
  const write = (words: string) => t.mutation(api.live.write, { ticket: TICKET, words });
  const lit = async () =>
    (await t.query(api.live.forOwner, { ownerKey: OWNER }))[0]?.terms.map(({ label }) => label);
  return { t, write, lit };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

test("terms light up as they are named, and go out when the words are taken back", async () => {
  const { t, write, lit } = await startWithLook();
  expect(await lit()).toEqual([]);
  await write("something with pyth");
  expect(await lit()).toEqual([]);
  await write("something with python and terraform");
  expect(await lit()).toEqual(["Python", "Terraform"]);
  await write("something with terraform");
  expect(await lit()).toEqual(["Terraform"]);
  // The words themselves are kept nowhere.
  const looks = await t.run(async (ctx) => await ctx.db.query("looks").collect());
  expect(JSON.stringify(looks)).not.toContain("something");
});

test("an absent term does not light up", async () => {
  const { write, lit } = await startWithLook();
  await write("kotlin");
  expect(await lit()).toEqual([]);
});

test("nothing changes after the first answer is in", async () => {
  const { t, write, lit } = await startWithLook();
  await write("python");
  await t.mutation(api.looks.recall, { ticket: TICKET, remembered: "python" });
  await write("python and terraform");
  expect(await lit()).toEqual(["Python"]);
  expect((await t.query(api.live.forOwner, { ownerKey: OWNER }))[0]?.isLocked).toBe(true);
});

test("a reader of a real page is not told which words are right, a reader of an example is", async () => {
  const real = await startWithLook();
  await real.write("python");
  expect(await real.t.query(api.live.forExample, { ticket: TICKET })).toBeNull();
  const example = await startWithLook({ kind: "demo" });
  await example.write("python");
  expect((await example.t.query(api.live.forExample, { ticket: TICKET }))?.terms).toHaveLength(1);
});

test("on a made-up page every printed word lights up, on a real one only the terms", async () => {
  const words = "a python manager with a team of 26, violin";
  const example = await startWithLook({ kind: "demo", slug: "demo-3" });
  await example.write(words);
  const page = await example.t.query(api.live.forExample, { ticket: TICKET });
  expect(page?.terms.map(({ label }) => label)).toEqual(["Python"]);
  expect(page?.printed.map(({ label }) => label)).toEqual(["Manager", "team of 26"]);
  const looks = await example.t.run(async (ctx) => await ctx.db.query("looks").collect());
  expect(JSON.stringify(looks)).not.toMatch(/manager|violin/);

  const real = await startWithLook({ slug: "demo-3" });
  await real.write(words);
  expect((await real.t.query(api.live.forOwner, { ownerKey: OWNER }))[0]?.printed).toEqual([]);
});

test("the printed words come back with the result, and the look forgets them", async () => {
  const { t } = await startWithLook({ kind: "demo", slug: "demo-3" });
  await t.mutation(api.looks.recall, { ticket: TICKET, remembered: "team of 26" });
  await t.mutation(api.looks.answer, {
    ticket: TICKET,
    roleChoice: 0,
    tappedTermIds: [],
    glance: { x: 0.1, y: 0.1 },
    call: "no",
  });
  const reveal = await t.query(api.looks.reveal, { ticket: TICKET });
  expect(reveal?.printed.map(({ label }) => label)).toEqual(["team of 26"]);
  expect(reveal?.words).toEqual({ written: 3, all: 384 });
  expect(reveal?.call).toBe("no");
  const [look] = await t.run(async (ctx) => await ctx.db.query("looks").collect());
  expect(look?.printed).toBeUndefined();
});

test("nothing can be written while the page is open, or when the look is over", async () => {
  const { write } = await startWithLook({ state: "open" });
  await expect(write("python")).rejects.toThrow("when the six seconds are over");
  const late = await startWithLook();
  vi.setSystemTime(Date.now() + 16 * 60_000);
  await expect(late.write("python")).rejects.toThrow("This look is over");
});

test("nothing is shown with a wrong key", async () => {
  const { t, write } = await startWithLook();
  await write("python");
  expect(await t.query(api.live.forOwner, { ownerKey: "wrong" })).toEqual([]);
});

test("the locked sheet shows the answer that was sent, not the last words on the way to it", async () => {
  const late = await startWithLook();
  await late.write("p");
  await late.t.mutation(api.looks.recall, { ticket: TICKET, remembered: "python and terraform" });
  await late.write("python and terraform");
  expect(await late.lit()).toEqual(["Python", "Terraform"]);
  const emptied = await startWithLook();
  await emptied.write("python");
  await emptied.t.mutation(api.looks.recall, { ticket: TICKET, remembered: "" });
  expect(await emptied.lit()).toEqual([]);
});

test("each reader has a sheet, and nobody hides another", async () => {
  const { t, write } = await startWithLook();
  await t.run(async (ctx) => {
    const { _id, _creationTime, ...look } = (await ctx.db.query("looks").first())!;
    await ctx.db.insert("looks", { ...look, ticket: "second", reviewerKey: "second" });
  });
  await write("python");
  await t.mutation(api.live.write, { ticket: "second", words: "terraform" });
  const pages = await t.query(api.live.forOwner, { ownerKey: OWNER });
  expect(pages.map(({ terms }) => terms.map(({ label }) => label))).toEqual([["Python"], ["Terraform"]]);
});

test("a term without a known place is named, without a box", async () => {
  const { t, write } = await startWithLook();
  await t.run(async (ctx) => {
    for (const term of await ctx.db.query("terms").collect()) await ctx.db.patch(term._id, { box: undefined });
  });
  await write("python");
  const [page] = await t.query(api.live.forOwner, { ownerKey: OWNER });
  expect(page?.terms).toMatchObject([{ label: "Python", box: null }]);
});

test("a term that was heard stays while the person speaks, and the final words decide", async () => {
  const { t, lit } = await startWithLook();
  const hear = (words: string, isSpeaking: boolean) =>
    t.mutation(api.live.write, { ticket: TICKET, words, isSpeaking });
  await hear("python", true);
  await hear("pie on and terraform", true);
  expect(await lit()).toEqual(["Python", "Terraform"]);
  await hear("pie on and terraform", false);
  expect(await lit()).toEqual(["Terraform"]);
});

test("the owner can play an answer back, without what was taken back", async () => {
  const { t, write } = await startWithLook();
  vi.advanceTimersByTime(2_000);
  await write("python");
  vi.advanceTimersByTime(3_000);
  await write("python and terraform and kotlin");
  vi.advanceTimersByTime(1_000);
  await write("terraform, then python"); // what was named before keeps its time
  await t.mutation(api.looks.recall, { ticket: TICKET, remembered: "terraform" });
  await t.mutation(api.looks.answer, { ticket: TICKET, roleChoice: 0, tappedTermIds: [], glance: { x: 0.5, y: 0.5 }, call: "yes" });
  const results = await t.query(api.results.forOwner, { ownerKey: OWNER });
  const labels = new Map<string, string>(results?.terms.map(({ termId, label }) => [termId, label]));
  expect(results?.answers[0]?.arrivals.map(({ id, after }) => [labels.get(id), after])).toEqual([["Terraform", 5_000]]);
  // The reader's own ticket does not give the times of a real page.
  expect((await t.query(api.looks.reveal, { ticket: TICKET }))?.arrivals).toEqual([]);
  const looks = await t.run(async (ctx) => await ctx.db.query("looks").collect());
  expect(looks[0]?.moments).toBeUndefined();
});

test("on an example the printed words have their times too, and nobody else gets them", async () => {
  const { t, write } = await startWithLook({ kind: "demo", slug: "demo-3" });
  vi.advanceTimersByTime(1_000);
  await write("a team");
  vi.advanceTimersByTime(4_000);
  await write("a team of 26, choir");
  await t.mutation(api.looks.recall, { ticket: TICKET, remembered: "a team of 26, choir" });
  await t.mutation(api.looks.answer, { ticket: TICKET, roleChoice: 0, tappedTermIds: [], glance: { x: 0.5, y: 0.5 }, call: "yes" });
  const reveal = await t.query(api.looks.reveal, { ticket: TICKET });
  const labels = new Map(reveal?.printed.map(({ key, label }) => [key, label]));
  const arrivals = reveal?.arrivals.map(({ id, after }) => [labels.get(id), after]);
  expect(arrivals).toContainEqual(["choir", 5_000]);
  expect(arrivals?.map(([label]) => label)).toContain("team of 26");
  const results = await t.query(api.results.forDemo, { slug: "demo-3" });
  expect(results?.answers.every(({ arrivals: times }) => times.length === 0)).toBe(true);
});

test("words around a term, and words that move to another place, keep their own times", async () => {
  const { t, write } = await startWithLook({ kind: "demo", slug: "demo-3" });
  await t.run(async (ctx) => {
    const resume = await ctx.db.query("resumes").first();
    const example = demoPages.find(({ slug }) => slug === "demo-3")?.terms.find(({ label }) => label === "front of house");
    if (resume !== null && example !== undefined) {
      await ctx.db.insert("terms", { resumeId: resume._id, label: example.label, kind: "target", asked: true, box: example.box });
    }
  });
  const parts = ["hospitality", ", front of house", " staff"];
  for (const [index] of parts.entries()) {
    vi.advanceTimersByTime(1_000);
    await write(parts.slice(0, index + 1).join(""));
  }
  await t.mutation(api.looks.recall, { ticket: TICKET, remembered: parts.join("") });
  await t.mutation(api.looks.answer, { ticket: TICKET, roleChoice: 0, tappedTermIds: [], glance: { x: 0.5, y: 0.5 }, call: "yes" });
  const reveal = await t.query(api.looks.reveal, { ticket: TICKET });
  const labels = new Map<string, string>([
    ...(reveal?.terms ?? []).map(({ termId, label }) => [termId, label] as const),
    ...(reveal?.printed ?? []).map(({ key, label }) => [key, label] as const),
  ]);
  const arrivals = reveal?.arrivals.map(({ id, after }) => [labels.get(id)?.toLowerCase(), after]);
  expect(arrivals).toHaveLength(3);
  expect(arrivals).toEqual(expect.arrayContaining([["hospitality", 1_000], ["front of house", 2_000], ["staff", 3_000]]));
});
