import { TableAggregate } from "@convex-dev/aggregate";
import { v } from "convex/values";
import type { Infer } from "convex/values";
import { components } from "./_generated/api";
import type { DataModel, Doc, Id } from "./_generated/dataModel";
import { query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { isNobody } from "../shared/robot.ts";
import { boxValidator, callValidator, termKindValidator } from "./schema.ts";
import { isSameJob, pairTerms } from "../shared/compare.ts";
import { demoPages } from "../shared/demo/pages.ts";
import { medianFold } from "../shared/fold.ts";
import { scoreAnswer, summarise } from "../shared/score.ts";
import { MOST_EXTRAS } from "../shared/terms.ts";

export const MOST_TESTED_TERMS = 24;
export const MOST_TERMS = MOST_TESTED_TERMS + MOST_EXTRAS; // stored with one page
const NEWEST_ANSWERS = 100;
const MOST_LOOKING_NOW = 20;

// Counts real answers only: no samples, and no test robot.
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

export async function countFinishedLook(ctx: MutationCtx, answerId: Id<"answers">): Promise<void> {
  const answer = await ctx.db.get("answers", answerId);
  if (answer === null || answer.isSample || answer.byRobot === true) return;
  await finishedByPage.insert(ctx, answer);
}

/** Tolerates a missing entry, so a page can always be deleted. */
export async function uncountFinishedLook(ctx: MutationCtx, answer: Doc<"answers">): Promise<void> {
  if (answer.isSample) return;
  await finishedByPage.deleteIfExists(ctx, answer);
}

/**
 * Whether any of a term was on the reviewer's screen. Yes when either place is unknown, so that
 * nothing is called out of reach without proof.
 */
export function wasReached(term: Doc<"terms">, answer: Pick<Doc<"answers">, "onScreen">): boolean {
  const { box } = term;
  const { onScreen } = answer;
  if (box === undefined || onScreen === undefined) return true;
  return box.y < onScreen.bottom && box.y + box.height > onScreen.top;
}

export const arrivalValidator = v.object({ id: v.string(), after: v.number() });

/** When each term was first named, in milliseconds after the look closed. */
export function arrivalsOf(answer: Pick<Doc<"answers">, "moments">): Infer<typeof arrivalValidator>[] {
  return (answer.moments ?? []).flatMap(({ termId, after }) => (termId === undefined ? [] : [{ id: termId, after }]));
}

const talliedTermValidator = v.object({
  label: v.string(),
  kind: termKindValidator,
  remembered: v.number(), // people who tapped it, named it, or both
  box: v.union(boxValidator, v.null()), // null when nobody remembered it, or it has no place
});

// Only what the page shows, which is counts and where the remembered terms stood. Whoever has this
// page's key need not have the key of the version before, so its image and words stay out.
const comparisonValidator = v.object({
  before: v.object({
    answered: v.number(), // everyone, while the counts below are of the newest answers
    realCount: v.number(),
    roleCorrectCount: v.number(),
    callYesCount: v.number(),
    pageWidth: v.number(),
    pageHeight: v.number(),
  }),
  isSameJob: v.boolean(),
  expiresAt: v.number(), // when the version before is deleted, and the comparison with it
  terms: v.array(
    v.object({
      before: v.union(talliedTermValidator, v.null()), // null when that version did not test it
      now: v.union(talliedTermValidator, v.null()),
    }),
  ),
});

const foldValidator = v.object({
  medianBottom: v.number(),
  reachedEndCount: v.number(),
  measuredCount: v.number(),
});

const resultsValidator = v.object({
  kind: v.union(v.literal("demo"), v.literal("user")),
  slug: v.string(),
  title: v.string(),
  pageWidth: v.number(),
  pageHeight: v.number(),
  imageUrl: v.union(v.string(), v.null()), // null on demos: /api/page?demo= serves those
  expiresAt: v.number(),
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
      kind: termKindValidator,
      asked: v.boolean(),
      box: v.union(boxValidator, v.null()),
      shown: v.number(),
      tapped: v.number(),
      recalled: v.number(),
      remembered: v.number(), // people who tapped it, named it, or both
      partly: v.number(), // people who named a part of it and did not pick it
      notReached: v.number(), // people who missed it and never had it on screen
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
      arrivals: v.array(arrivalValidator), // for the owner only, and empty for an older answer
    }),
  ),
  summary: v.object({
    realCount: v.number(),
    roleCorrectCount: v.number(),
    callYesCount: v.number(),
    callMaybeCount: v.number(),
    score: v.union(v.number(), v.null()),
  }),
  fold: v.union(foldValidator, v.null()),
  // Null when this is the first version, "deleted" when the version before is gone.
  comparison: v.union(comparisonValidator, v.literal("deleted"), v.null()),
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

/** Apart from the results, because it changes twice with every look and they are long. */
export const lookingNow = query({
  args: { page: v.union(v.object({ slug: v.string() }), v.object({ ownerKey: v.string() })) },
  returns: v.number(),
  handler: async (ctx, { page }) => {
    const resume = await ("ownerKey" in page
      ? ctx.db.query("resumes").withIndex("by_ownerKey", (q) => q.eq("ownerKey", page.ownerKey)).unique()
      : ctx.db.query("resumes").withIndex("by_slug", (q) => q.eq("slug", page.slug)).unique());
    // Only its owner hears who is at a real page.
    if (resume === null || (resume.kind === "user" && !("ownerKey" in page))) return 0;
    const open = await ctx.db
      .query("looks")
      .withIndex("by_resumeId_and_state", (q) => q.eq("resumeId", resume._id).eq("state", "open"))
      .take(MOST_LOOKING_NOW);
    return open.filter((look) => resume.kind === "user" || !isNobody(look.reviewerKey)).length;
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

async function newestAnswers(ctx: QueryCtx, resumeId: Id<"resumes">): Promise<Doc<"answers">[]> {
  const answers = await ctx.db
    .query("answers")
    .withIndex("by_resumeId", (q) => q.eq("resumeId", resumeId))
    .order("desc")
    .take(NEWEST_ANSWERS);
  // The robot has one answer per page at most, because each new one replaces the last.
  return answers.filter((answer) => answer.byRobot !== true);
}

function tallied(terms: readonly Doc<"terms">[], answers: readonly Doc<"answers">[]) {
  return terms.map((term) => {
    const remembered = answers.filter((answer) => cameUp(term, answer)).length;
    return {
      label: term.label,
      kind: term.kind,
      remembered,
      box: remembered > 0 ? (term.box ?? null) : null,
    };
  });
}

/** This version beside the one before. `terms` and `answers` are this version's, without samples. */
async function comparisonOf(
  ctx: QueryCtx,
  resume: Doc<"resumes">,
  terms: readonly Doc<"terms">[],
  answers: readonly Doc<"answers">[],
): Promise<Infer<typeof comparisonValidator> | "deleted" | null> {
  const beforeId = resume.earlierVersions?.[0];
  if (beforeId === undefined) return null;
  const before = await ctx.db.get("resumes", beforeId);
  if (before === null) return "deleted";
  const answersBefore = (await newestAnswers(ctx, before._id)).filter((answer) => !answer.isSample);
  const termsBefore = await termsOf(ctx, before._id);
  return {
    before: {
      answered: await finishedByPage.count(ctx, { namespace: before._id }),
      realCount: answersBefore.length,
      roleCorrectCount: answersBefore.filter((answer) => answer.roleChoice === before.roleAnswer).length,
      callYesCount: answersBefore.filter((answer) => answer.call === "yes").length,
      pageWidth: before.pageWidth,
      pageHeight: before.pageHeight,
    },
    isSameJob: isSameJob(titleOf(before), titleOf(resume)),
    expiresAt: before.expiresAt,
    terms: pairTerms(tallied(termsBefore, answersBefore), tallied(terms, answers)),
  };
}

async function resultsOf(
  ctx: QueryCtx,
  resume: Doc<"resumes">,
  reader: "owner" | "anyone",
): Promise<Infer<typeof resultsValidator>> {
  const terms = await termsOf(ctx, resume._id);
  const answers = await newestAnswers(ctx, resume._id);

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
      arrivals: reader === "owner" ? arrivalsOf(answer) : [],
    };
  });
  const real = answers.filter((answer) => !answer.isSample);
  const samples = answers.filter((answer) => answer.isSample);
  const stretches = real.flatMap((answer) =>
    answer.onScreen === undefined ? [] : [answer.onScreen],
  );

  return {
    kind: resume.kind,
    slug: resume.slug,
    title: titleOf(resume),
    pageWidth: resume.pageWidth,
    pageHeight: resume.pageHeight,
    imageUrl: reader === "owner" ? await ctx.storage.getUrl(resume.pageStorageId) : null,
    expiresAt: resume.expiresAt,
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
      shown: real.length, // every reviewer is shown every tested term
      tapped: real.filter((answer) => answer.tappedTermIds.includes(term._id)).length,
      recalled: real.filter((answer) => answer.recalledTermIds.includes(term._id)).length,
      remembered: real.filter((answer) => cameUp(term, answer)).length,
      partly: real.filter((answer) => namedInPart(term, answer)).length,
      notReached: real.filter(
        (answer) => !cameUp(term, answer) && !namedInPart(term, answer) && !wasReached(term, answer),
      ).length,
      sampleShown: samples.length,
      sampleTapped: samples.filter((answer) => answer.tappedTermIds.includes(term._id)).length,
    })),
    answers: rows,
    summary: summarise(rows),
    fold: medianFold(stretches),
    comparison: await comparisonOf(ctx, resume, terms, real),
  };
}

/** Named in part from memory, and not picked from the list. */
export function namedInPart(term: Doc<"terms">, answer: Doc<"answers">): boolean {
  return answer.partlyTermIds?.includes(term._id) === true && !cameUp(term, answer);
}

// Tapped, named from memory, or both.
function cameUp(term: Doc<"terms">, answer: Doc<"answers">): boolean {
  return answer.tappedTermIds.includes(term._id) || answer.recalledTermIds.includes(term._id);
}
