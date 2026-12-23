// Puts the demo pages in the database: npx convex run seed:run
// Safe to run again. A page is replaced only when its content has changed.

import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction, internalMutation, internalQuery } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { recalledTerms, scoreAnswer } from "../shared/score.ts";
import type { TermKind } from "../shared/score.ts";
import { demoPages } from "../shared/demo/pages.ts";
import type { DemoPage } from "../shared/demo/types.ts";
import { deleteFile } from "./looks.ts";
import { randomKey } from "../shared/randomKey.ts";
import { MOST_DEMOS } from "./resumes.ts";
import { uncountFinishedLook } from "./results.ts";

const NEVER_EXPIRES = Date.UTC(9999, 0, 1);
const ANSWER_BATCH = 25;

// Demo pages have no guest, so this field records which version of the page is stored.
function versionKey(page: DemoPage): string {
  return `demo:${page.fingerprint}`;
}

function demoPage(slug: string): DemoPage {
  const page = demoPages.find((candidate) => candidate.slug === slug);
  if (page === undefined) throw new Error(`There is no demo page called ${slug}.`);
  return page;
}

async function storedPage(ctx: QueryCtx, slug: string): Promise<Doc<"resumes"> | null> {
  return await ctx.db
    .query("resumes")
    .withIndex("by_slug", (q) => q.eq("slug", slug))
    .unique();
}

export const run = internalAction({
  args: {},
  returns: v.null(),
  handler: async (ctx): Promise<null> => {
    for (const page of demoPages) {
      const isCurrent: boolean = await ctx.runQuery(internal.seed.isCurrent, { slug: page.slug });
      if (isCurrent) continue;
      const pageStorageId = await ctx.storage.store(new Blob([page.svg], { type: "image/svg+xml" }));
      await ctx.runMutation(internal.seed.putPage, { slug: page.slug, pageStorageId });
    }
    return null;
  },
});

export const isCurrent = internalQuery({
  args: { slug: v.string() },
  returns: v.boolean(),
  handler: async (ctx, { slug }) => {
    const stored = await storedPage(ctx, slug);
    return stored?.guestKey === versionKey(demoPage(slug));
  },
});

export const putPage = internalMutation({
  args: { slug: v.string(), pageStorageId: v.id("_storage") },
  returns: v.null(),
  handler: async (ctx, { slug, pageStorageId }) => {
    const page = demoPage(slug);
    const stored = await storedPage(ctx, slug);
    if (stored?.guestKey === versionKey(page)) {
      // Another run stored this version first.
      await ctx.storage.delete(pageStorageId);
      return null;
    }
    if (stored !== null) {
      // Old answers point at terms that are gone, so they go with the page.
      await deleteFile(ctx, stored.pageStorageId);
      await ctx.db.delete("resumes", stored._id);
      await ctx.scheduler.runAfter(0, internal.resumes.clearPage, { resumeId: stored._id });
    }

    const resumeId = await ctx.db.insert("resumes", {
      kind: "demo",
      slug,
      ownerKey: randomKey(32),
      guestKey: versionKey(page),
      roleOptions: page.roleOptions,
      roleAnswer: page.roleAnswer,
      pageStorageId,
      pageWidth: page.width,
      pageHeight: page.height,
      blurDataUrl: page.blurDataUrl,
      postingId: await putPosting(ctx, page),
      missingTerms: page.missingTerms,
      expiresAt: NEVER_EXPIRES,
    });
    const terms: { id: Id<"terms">; label: string; kind: TermKind }[] = [];
    for (const term of page.terms) {
      const id = await ctx.db.insert("terms", { resumeId, ...term });
      terms.push({ id, label: term.label, kind: term.kind });
    }
    await putSampleAnswers(ctx, resumeId, page, terms);
    return null;
  },
});

/**
 * Deletes every real answer on the example pages, a batch at a time. The samples stay.
 * For the owner to run by hand: npx convex run seed:clearRealAnswers
 * With {"reviewerKey": "..."} only the answers of that browser go.
 */
export const clearRealAnswers = internalMutation({
  args: { reviewerKey: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, { reviewerKey }): Promise<null> => {
    const pages = await ctx.db
      .query("resumes")
      .withIndex("by_kind", (q) => q.eq("kind", "demo"))
      .take(MOST_DEMOS);
    let mayHaveMore = false;
    for (const page of pages) {
      if (reviewerKey !== undefined) {
        const looks = await ctx.db
          .query("looks")
          .withIndex("by_resumeId_and_reviewerKey", (q) =>
            q.eq("resumeId", page._id).eq("reviewerKey", reviewerKey),
          )
          .take(ANSWER_BATCH);
        for (const look of looks) {
          const answer = await ctx.db
            .query("answers")
            .withIndex("by_lookId", (q) => q.eq("lookId", look._id))
            .first();
          if (answer === null) continue;
          await uncountFinishedLook(ctx, answer);
          await ctx.db.delete("answers", answer._id);
          await ctx.db.delete("looks", look._id);
        }
        continue;
      }
      // Samples are stored together with their page, so every real answer is newer.
      const newest = await ctx.db
        .query("answers")
        .withIndex("by_resumeId", (q) => q.eq("resumeId", page._id))
        .order("desc")
        .take(ANSWER_BATCH);
      const real = newest.filter((answer) => !answer.isSample);
      for (const answer of real) {
        await uncountFinishedLook(ctx, answer);
        await ctx.db.delete("answers", answer._id);
        if (answer.lookId !== undefined) await ctx.db.delete("looks", answer.lookId);
      }
      if (real.length === ANSWER_BATCH) mayHaveMore = true;
    }
    if (mayHaveMore) await ctx.scheduler.runAfter(0, internal.seed.clearRealAnswers, {});
    return null;
  },
});

async function putPosting(ctx: MutationCtx, page: DemoPage): Promise<Id<"postings">> {
  const posting = {
    urlKey: `demo:${page.slug}`,
    status: "ready" as const,
    source: "pasted" as const,
    ...page.posting,
  };
  const stored = await ctx.db
    .query("postings")
    .withIndex("by_urlKey", (q) => q.eq("urlKey", posting.urlKey))
    .unique();
  if (stored === null) return await ctx.db.insert("postings", posting);
  await ctx.db.replace("postings", stored._id, posting);
  return stored._id;
}

// Straight into the table: sample answers have no look and never reach the aggregate. Like any
// answer on a demo, they keep the terms that were named and not the words.
async function putSampleAnswers(
  ctx: MutationCtx,
  resumeId: Id<"resumes">,
  page: DemoPage,
  terms: readonly { id: Id<"terms">; label: string; kind: TermKind }[],
): Promise<void> {
  for (const { roleChoice, remembered, tapped, glance, call } of page.samples) {
    const recalled = new Set(remembered === undefined ? [] : recalledTerms(remembered, terms));
    const recalledTermIds = terms.filter(({ id }) => recalled.has(id)).map(({ id }) => id);
    const tappedTermIds = terms.filter((_, index) => tapped.includes(index)).map(({ id }) => id);
    const { score } = scoreAnswer({ terms, tappedIds: tappedTermIds, recalledIds: recalledTermIds });
    await ctx.db.insert("answers", {
      resumeId,
      isSample: true,
      roleChoice,
      recalledTermIds,
      tappedTermIds,
      glance,
      call,
      score,
    });
  }
}
