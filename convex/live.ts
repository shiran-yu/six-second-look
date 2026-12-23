// While a reader writes or says what they remember, the terms they name light up on a blank page in
// front of the owner. Term ids are kept here for that time, never the words.

import { v } from "convex/values";
import type { Infer } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import type { QueryCtx } from "./_generated/server";
import { MOST_REMEMBERED_CHARACTERS, lookByTicket, lookToAnswer } from "./looks.ts";
import { termsOf } from "./results.ts";
import { boxValidator } from "./schema.ts";
import { ROBOT_REVIEWER_KEY } from "../shared/robot.ts";
import { recalledTerms } from "../shared/score.ts";

const litPageValidator = v.object({
  pageWidth: v.number(),
  pageHeight: v.number(),
  isLocked: v.boolean(), // the first answer is in, so nothing more lights up
  since: v.number(), // when the look closed
  terms: v.array(v.object({ termId: v.id("terms"), label: v.string(), box: boxValidator })),
});

/** The browser calls this about once a second while the first answer is being written. */
export const write = mutation({
  args: { ticket: v.string(), words: v.string() },
  returns: v.null(),
  handler: async (ctx, { ticket, words }) => {
    const look = await lookToAnswer(ctx, ticket);
    if (look.remembered !== undefined) return null;
    const terms = (await termsOf(ctx, look.resumeId)).map(({ _id, label }) => ({ id: _id, label }));
    const named = new Set(recalledTerms(words.slice(0, MOST_REMEMBERED_CHARACTERS), terms));
    const litTermIds = terms.filter(({ id }) => named.has(id)).map(({ id }) => id);
    if (litTermIds.join() !== (look.litTermIds ?? []).join()) {
      await ctx.db.patch("looks", look._id, { litTermIds });
    }
    return null;
  },
});

/** For the owner: the newest reader who is answering right now. */
export const forOwner = query({
  args: { ownerKey: v.string() },
  returns: v.union(v.null(), litPageValidator),
  handler: async (ctx, { ownerKey }) => {
    const resume = await ctx.db
      .query("resumes")
      .withIndex("by_ownerKey", (q) => q.eq("ownerKey", ownerKey))
      .unique();
    if (resume === null) return null;
    const look = await ctx.db
      .query("looks")
      .withIndex("by_resumeId_and_state", (q) => q.eq("resumeId", resume._id).eq("state", "closed"))
      .order("desc")
      .first();
    return look === null || look.reviewerKey === ROBOT_REVIEWER_KEY ? null : await litPage(ctx, resume, look);
  },
});

/** For /both, on an example only: a reader of a real page is not told which of their words are right. */
export const forExample = query({
  args: { ticket: v.string() },
  returns: v.union(v.null(), litPageValidator),
  handler: async (ctx, { ticket }) => {
    const look = await lookByTicket(ctx, ticket);
    if (look?.state !== "closed") return null;
    const resume = await ctx.db.get("resumes", look.resumeId);
    return resume?.kind === "demo" ? await litPage(ctx, resume, look) : null;
  },
});

async function litPage(
  ctx: QueryCtx,
  resume: Doc<"resumes">,
  look: Doc<"looks">,
): Promise<Infer<typeof litPageValidator>> {
  const lit = new Set(look.litTermIds);
  return {
    pageWidth: resume.pageWidth,
    pageHeight: resume.pageHeight,
    isLocked: look.remembered !== undefined,
    since: look.closesAt ?? look._creationTime,
    terms: (await termsOf(ctx, resume._id)).flatMap(({ _id, label, box }) =>
      box !== undefined && lit.has(_id) ? [{ termId: _id, label, box }] : [],
    ),
  };
}
