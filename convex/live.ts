// While a reader writes or says what they remember, the terms they name light up on a blank page in
// front of the owner. Term ids are kept here for that time, never the words.

import { v } from "convex/values";
import type { Infer } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import { MOST_REMEMBERED_CHARACTERS, litBy, lookByTicket, lookToAnswer } from "./looks.ts";
import { termsOf } from "./results.ts";
import { noteInRoom } from "./rooms.ts";
import { boxValidator } from "./schema.ts";
import { ROBOT_REVIEWER_KEY } from "../shared/robot.ts";

const MOST_READERS = 6; // shown at once
const STILL_THERE_EVERY_MS = 20_000;

const litPageValidator = v.object({
  lookId: v.id("looks"),
  pageWidth: v.number(),
  pageHeight: v.number(),
  isLocked: v.boolean(), // the first answer is in, so nothing more lights up
  activeAt: v.number(), // when the look closed, or the reader last wrote
  terms: v.array(
    v.object({ termId: v.id("terms"), label: v.string(), box: v.union(boxValidator, v.null()) }),
  ),
});

/** The browser calls this about once a second while the first answer is being written. */
export const write = mutation({
  args: { ticket: v.string(), words: v.string(), isSpeaking: v.optional(v.boolean()) },
  returns: v.null(),
  handler: async (ctx, { ticket, words, isSpeaking }) => {
    const look = await lookToAnswer(ctx, ticket);
    if (look.remembered !== undefined) return null;
    const lit = await litBy(ctx, look, words.slice(0, MOST_REMEMBERED_CHARACTERS));
    // Words still being heard change back and forth, so a term goes out only when they are final.
    if (isSpeaking === true) lit.litTermIds = [...new Set([...(look.litTermIds ?? []), ...lit.litTermIds])];
    const isSame = lit.litTermIds.join() === (look.litTermIds ?? []).join();
    // Every write runs the owner's query again, so one that changes nothing is skipped.
    if (isSame && lit.litAt < (look.litAt ?? 0) + STILL_THERE_EVERY_MS) return null;
    await ctx.db.patch("looks", look._id, lit);
    if (!isSame) await noteInRoom(ctx, look, { termIds: lit.litTermIds });
    return null;
  },
});

/** For the owner: everyone whose look is over and whose answer is not in yet, first come first. */
export const forOwner = query({
  args: { ownerKey: v.string() },
  returns: v.array(litPageValidator),
  handler: async (ctx, { ownerKey }) => {
    const resume = await ctx.db
      .query("resumes")
      .withIndex("by_ownerKey", (q) => q.eq("ownerKey", ownerKey))
      .unique();
    if (resume === null) return [];
    const looks = await ctx.db
      .query("looks")
      .withIndex("by_resumeId_and_state", (q) => q.eq("resumeId", resume._id).eq("state", "closed"))
      .order("desc")
      .take(MOST_READERS);
    const terms = await termsOf(ctx, resume._id);
    return looks
      .filter((look) => look.reviewerKey !== ROBOT_REVIEWER_KEY)
      .reverse()
      .map((look) => litPage(resume, terms, look));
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
    return resume?.kind === "demo" ? litPage(resume, await termsOf(ctx, resume._id), look) : null;
  },
});

function litPage(
  resume: Doc<"resumes">,
  terms: readonly Doc<"terms">[],
  look: Doc<"looks">,
): Infer<typeof litPageValidator> {
  const lit = new Set(look.litTermIds);
  return {
    lookId: look._id,
    pageWidth: resume.pageWidth,
    pageHeight: resume.pageHeight,
    isLocked: look.remembered !== undefined,
    activeAt: look.litAt ?? look.closesAt ?? look._creationTime,
    terms: terms
      .filter(({ _id, kind }) => kind !== "decoy" && lit.has(_id))
      .map(({ _id, label, box }) => ({ termId: _id, label, box: box ?? null })),
  };
}
