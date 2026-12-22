import { TableAggregate } from "@convex-dev/aggregate";
import { v } from "convex/values";
import type { Infer } from "convex/values";
import { components } from "./_generated/api";
import type { DataModel, Doc, Id } from "./_generated/dataModel";
import { query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { boxValidator, callValidator } from "./schema.ts";
import { demoPages } from "../shared/demo/pages.ts";
import { scoreAnswer, summarise } from "../shared/score.ts";

export const MOST_TERMS = 24;
const NEWEST_ANSWERS = 100;
const MOST_LOOKING_NOW = 20;

// Both count real answers only. Sample answers never reach them.
const finishedByPage = new TableAggregate<{
  Namespace: Id<"resumes">;
  Key: null;
  DataModel: DataModel;
  TableName: "answers";
}>(components.aggregate, {
  name: "finishedByPage",
  namespace: (answer) => answer.resumeId,
  sortKey: () => null,
});

const finishedEverywhere = new TableAggregate<{
  Key: null;
  DataModel: DataModel;
  TableName: "answers";
}>(components.aggregate, {
  name: "finishedEverywhere",
  sortKey: () => null,
});

export async function countFinishedLook(ctx: MutationCtx, answerId: Id<"answers">): Promise<void> {
  const answer = await ctx.db.get("answers", answerId);
  if (answer === null || answer.isSample) return;
  await finishedByPage.insert(ctx, answer);
  await finishedEverywhere.insert(ctx, answer);
}

/** Tolerates a missing entry, so a page can always be deleted. */
export async function uncountFinishedLook(ctx: MutationCtx, answer: Doc<"answers">): Promise<void> {
  if (answer.isSample) return;
  await finishedByPage.deleteIfExists(ctx, answer);
  await finishedEverywhere.deleteIfExists(ctx, answer);
}

const resultsValidator = v.object({
  kind: v.union(v.literal("demo"), v.literal("user")),
  slug: v.string(),
  title: v.string(),
  pageWidth: v.number(),
  pageHeight: v.number(),
  imageUrl: v.union(v.string(), v.null()), // null on demos: /api/page?demo= serves those
  expiresAt: v.number(),
  lookingNow: v.number(),
  realCount: v.number(),
  sampleCount: v.number(),
  posting: v.union(
    v.null(),
    v.object({
      title: v.union(v.string(), v.null()),
      employer: v.union(v.string(), v.null()),
      url: v.union(v.string(), v.null()),
    }),
  ),
  missingTerms: v.array(v.string()),
  terms: v.array(
    v.object({
      termId: v.id("terms"),
      label: v.string(),
      kind: v.union(v.literal("target"), v.literal("decoy")),
      asked: v.boolean(),
      box: v.union(boxValidator, v.null()),
      shown: v.number(),
      tapped: v.number(),
      recalled: v.number(),
      remembered: v.number(), // people who tapped it, named it, or both
      sampleShown: v.number(),
      sampleTapped: v.number(),
    }),
  ),
  answers: v.array(
    v.object({
      answerId: v.id("answers"),
      isSample: v.boolean(),
      at: v.number(),
      roleCorrect: v.boolean(),
      hits: v.number(),
      falseAlarms: v.number(),
      score: v.number(),
      glance: v.object({ x: v.number(), y: v.number() }),
      call: callValidator,
      words: v.union(v.string(), v.null()), // the reviewer's own words, for the owner only
    }),
  ),
  summary: v.object({
    realCount: v.number(),
    roleCorrectCount: v.number(),
    callYesCount: v.number(),
    roleCorrectRate: v.union(v.number(), v.null()),
    callYesRate: v.union(v.number(), v.null()),
    score: v.union(v.number(), v.null()),
  }),
});

export const forOwner = query({
  args: { ownerKey: v.string() },
  returns: v.union(v.null(), resultsValidator),
  handler: async (ctx, { ownerKey }) => {
    const resume = await ctx.db
      .query("resumes")
      .withIndex("by_ownerKey", (q) => q.eq("ownerKey", ownerKey))
      .unique();
    return resume === null ? null : await resultsOf(ctx, resume, "owner");
  },
});

export const forDemo = query({
  args: { slug: v.string() },
  returns: v.union(v.null(), resultsValidator),
  handler: async (ctx, { slug }) => {
    const resume = await ctx.db
      .query("resumes")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    return resume === null || resume.kind !== "demo" ? null : await resultsOf(ctx, resume, "anyone");
  },
});

export async function termsOf(ctx: QueryCtx, resumeId: Id<"resumes">): Promise<Doc<"terms">[]> {
  return await ctx.db
    .query("terms")
    .withIndex("by_resumeId", (q) => q.eq("resumeId", resumeId))
    .take(MOST_TERMS);
}

function titleOf(resume: Doc<"resumes">): string {
  const demoTitle =
    resume.kind === "demo" ? demoPages.find((page) => page.slug === resume.slug)?.title : undefined;
  return demoTitle ?? resume.roleOptions[resume.roleAnswer] ?? "";
}

async function postingOf(ctx: QueryCtx, resume: Doc<"resumes">) {
  if (resume.postingId === undefined) return null;
  const posting = await ctx.db.get("postings", resume.postingId);
  if (posting === null) return null;
  return {
    title: posting.title ?? null,
    employer: posting.employer ?? null,
    url: posting.url ?? null,
  };
}

async function resultsOf(
  ctx: QueryCtx,
  resume: Doc<"resumes">,
  reader: "owner" | "anyone",
): Promise<Infer<typeof resultsValidator>> {
  const terms = await termsOf(ctx, resume._id);
  const answers = await ctx.db
    .query("answers")
    .withIndex("by_resumeId", (q) => q.eq("resumeId", resume._id))
    .order("desc")
    .take(NEWEST_ANSWERS);
  const open = await ctx.db
    .query("looks")
    .withIndex("by_resumeId_and_state", (q) => q.eq("resumeId", resume._id).eq("state", "open"))
    .take(MOST_LOOKING_NOW);

  const scorable = terms.map((term) => ({ id: term._id, kind: term.kind }));
  const rows = answers.map((answer) => {
    const { hits, falseAlarms } = scoreAnswer({
      terms: scorable,
      tappedIds: answer.tappedTermIds,
      recalledIds: answer.recalledTermIds,
    });
    return {
      answerId: answer._id,
      isSample: answer.isSample,
      at: answer._creationTime,
      roleCorrect: answer.roleChoice === resume.roleAnswer,
      hits,
      falseAlarms,
      score: answer.score,
      glance: answer.glance,
      call: answer.call,
      words: reader === "owner" ? (answer.remembered ?? null) : null,
    };
  });
  const real = answers.filter((answer) => !answer.isSample);
  const samples = answers.filter((answer) => answer.isSample);

  return {
    kind: resume.kind,
    slug: resume.slug,
    title: titleOf(resume),
    pageWidth: resume.pageWidth,
    pageHeight: resume.pageHeight,
    imageUrl: reader === "owner" ? await ctx.storage.getUrl(resume.pageStorageId) : null,
    expiresAt: resume.expiresAt,
    lookingNow: open.length,
    realCount: await finishedByPage.count(ctx, { namespace: resume._id }),
    sampleCount: samples.length,
    posting: await postingOf(ctx, resume),
    missingTerms: resume.missingTerms,
    terms: terms.map((term) => ({
      termId: term._id,
      label: term.label,
      kind: term.kind,
      asked: term.asked,
      box: term.box ?? null,
      shown: real.length, // every reviewer is shown every term
      tapped: real.filter((answer) => answer.tappedTermIds.includes(term._id)).length,
      recalled: real.filter((answer) => answer.recalledTermIds.includes(term._id)).length,
      remembered: real.filter(
        (answer) =>
          answer.tappedTermIds.includes(term._id) || answer.recalledTermIds.includes(term._id),
      ).length,
      sampleShown: samples.length,
      sampleTapped: samples.filter((answer) => answer.tappedTermIds.includes(term._id)).length,
    })),
    answers: rows,
    summary: summarise(rows),
  };
}

/** Looks finished by real people, on every page that still exists. */
export const siteTotal = query({
  args: {},
  returns: v.number(),
  handler: async (ctx) => await finishedEverywhere.count(ctx),
});
