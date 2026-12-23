import { ConvexError, v } from "convex/values";
import type { Infer } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, internalQuery, mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { imageSize } from "../shared/imageSize.ts";
import { enforceLimit } from "./limits.ts";
import { deleteFile } from "./looks.ts";
import { clearRooms } from "./rooms.ts";
import { randomKey } from "../shared/randomKey.ts";
import { MOST_TERMS, MOST_TESTED_TERMS, termsOf, uncountFinishedLook } from "./results.ts";
import { boxValidator, termKindValidator } from "./schema.ts";
import { demoPages } from "../shared/demo/pages.ts";
import { MOST_EXTRAS } from "../shared/terms.ts";

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;

const PAGE_LIFETIME_MS = 30 * DAY;
// Long, because an old reading is used again when no new one can be made. A page lives 30 days.
const POSTING_LIFETIME_MS = 70 * DAY;

const IMAGE_TYPES = ["image/webp", "image/png", "image/jpeg"];
export const MOST_IMAGE_BYTES = 400 * 1024;
export const IMAGE_TOO_LARGE = "The page image is too large. It can be 400 kB and 10,000 pixels a side at most.";
const MOST_IMAGE_PIXELS = 10_000;
const BLUR_DATA_URL = /^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/;
const MOST_BLUR_CHARACTERS = 6 * 1024;
const MOST_LABEL_CHARACTERS = 80;
const MOST_ROLE_OPTIONS = 6;
const MOST_MISSING_TERMS = 60;
const MOST_EARLIER_VERSIONS = 10; // how far back a reviewer is recognised

// A page must be saved within an hour of its upload, so an older file without a page is abandoned.
const UPLOAD_LIFETIME_MS = HOUR;
const SWEEP_FROM_MS = 3 * DAY;
const SWEEP_UNTIL_MS = 2 * HOUR;
const FILE_BATCH = 200;

export const MOST_DEMOS = 20;
const EXPIRED_BATCH = 20;
const LOOK_BATCH = 50;
const ANSWER_BATCH = 25;
const FILM_BATCH = 10;
const POSTING_BATCH = 100;

const termValidator = v.object({
  label: v.string(),
  kind: termKindValidator,
  asked: v.boolean(),
  box: v.optional(boxValidator),
});

const NOT_AN_IMAGE = "The page must be a WebP, PNG or JPEG image.";

/** Throws unless the file is one of the photo formats a page may have. */
export function checkImageType(type: string | undefined): void {
  if (!IMAGE_TYPES.includes(type ?? "")) throw new ConvexError(NOT_AN_IMAGE);
}

/** Throws unless the file has the header of one of those formats, whatever its label says. */
export function checkImageBytes(bytes: Uint8Array): void {
  const size = imageSize(bytes);
  if (size === null) throw new ConvexError(NOT_AN_IMAGE);
  if (!isPixelLength(size.width) || !isPixelLength(size.height)) throw new ConvexError(IMAGE_TOO_LARGE);
}

// A throw undoes the whole mutation, a deletion too, so sweepUploads removes refused files.
async function checkImage(ctx: MutationCtx, storageId: Id<"_storage">): Promise<void> {
  const file = await ctx.db.system.get("_storage", storageId);
  if (file === null || Date.now() - file._creationTime > UPLOAD_LIFETIME_MS) {
    throw new ConvexError("The upload has expired. Choose your resume again.");
  }
  checkImageType(file.contentType);
  if (file.size > MOST_IMAGE_BYTES) throw new ConvexError(IMAGE_TOO_LARGE);
}

function isPixelLength(value: number): boolean {
  return value > 0 && value <= MOST_IMAGE_PIXELS;
}

function areLabels(labels: readonly string[]): boolean {
  return (
    new Set(labels).size === labels.length &&
    labels.every((label) => label.trim() !== "" && label.length <= MOST_LABEL_CHARACTERS)
  );
}

function isOnPage(box: Infer<typeof boxValidator>): boolean {
  const rounding = 1e-6;
  return (
    box.x >= 0 &&
    box.y >= 0 &&
    box.width > 0 &&
    box.height > 0 &&
    box.x + box.width <= 1 + rounding &&
    box.y + box.height <= 1 + rounding
  );
}

export const create = mutation({
  args: {
    guestKey: v.string(),
    pageStorageId: v.id("_storage"),
    pageWidth: v.number(),
    pageHeight: v.number(),
    blurDataUrl: v.string(),
    roleOptions: v.array(v.string()),
    roleAnswer: v.number(),
    postingId: v.optional(v.id("postings")),
    missingTerms: v.array(v.string()),
    terms: v.array(termValidator),
    previousKey: v.optional(v.string()), // the results key of the version before
  },
  returns: v.object({ slug: v.string(), ownerKey: v.string() }),
  handler: async (ctx, { terms, previousKey, ...page }) => {
    await enforceLimit(ctx, "createPage", page.guestKey);
    await checkImage(ctx, page.pageStorageId);
    // Deleting one of two pages would take the picture of the other.
    const sameImage = await ctx.db
      .query("resumes")
      .withIndex("by_pageStorageId", (q) => q.eq("pageStorageId", page.pageStorageId))
      .first();
    if (sameImage !== null) throw new ConvexError("This page image is already used. Upload it again.");
    if (!isPixelLength(page.pageWidth) || !isPixelLength(page.pageHeight)) {
      throw new ConvexError("The page image has no usable size.");
    }
    if (page.blurDataUrl.length > MOST_BLUR_CHARACTERS || !BLUR_DATA_URL.test(page.blurDataUrl)) {
      throw new ConvexError("The page preview could not be read.");
    }
    if (
      page.roleOptions.length < 2 ||
      page.roleOptions.length > MOST_ROLE_OPTIONS ||
      !areLabels(page.roleOptions) ||
      page.roleOptions[page.roleAnswer] === undefined
    ) {
      throw new ConvexError("The list of jobs is not complete.");
    }
    if (page.missingTerms.length > MOST_MISSING_TERMS || !areLabels(page.missingTerms)) {
      throw new ConvexError("The list of missing terms could not be read.");
    }
    const extraCount = terms.filter((term) => term.kind === "extra").length;
    if (
      extraCount > MOST_EXTRAS ||
      terms.length - extraCount > MOST_TESTED_TERMS ||
      !areLabels(terms.map((term) => term.label)) ||
      !terms.some((term) => term.kind === "target") ||
      !terms.some((term) => term.kind === "decoy")
    ) {
      throw new ConvexError("The list of terms to test is not complete.");
    }
    for (const { box, kind } of terms) {
      if (box !== undefined && (kind === "decoy" || !isOnPage(box))) {
        throw new ConvexError("One of the terms is not on the page.");
      }
    }
    if (page.postingId !== undefined && (await ctx.db.get("postings", page.postingId)) === null) {
      throw new ConvexError("The job posting is no longer stored. Add it again.");
    }
    const previous = previousKey === undefined ? null : await userPageOf(ctx, previousKey);
    if (previousKey !== undefined && previous === null) {
      throw new ConvexError("The earlier version is no longer stored. Press Create again to go on without it.");
    }

    const slug = randomKey(16);
    const ownerKey = randomKey(32);
    const resumeId = await ctx.db.insert("resumes", {
      ...page,
      kind: "user",
      slug,
      ownerKey,
      ...(previous === null
        ? {}
        : {
            earlierVersions: [previous._id, ...(previous.earlierVersions ?? [])].slice(
              0,
              MOST_EARLIER_VERSIONS,
            ),
          }),
      expiresAt: Date.now() + PAGE_LIFETIME_MS,
    });
    for (const term of terms) await ctx.db.insert("terms", { resumeId, ...term });
    return { slug, ownerKey };
  },
});

async function userPageOf(ctx: QueryCtx, ownerKey: string): Promise<Doc<"resumes"> | null> {
  const resume = await ctx.db
    .query("resumes")
    .withIndex("by_ownerKey", (q) => q.eq("ownerKey", ownerKey))
    .unique();
  return resume?.kind === "user" ? resume : null;
}

/** What the next version of a page takes over from this one. */
export const forNextVersion = query({
  args: { ownerKey: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      postingId: v.union(v.id("postings"), v.null()), // the posting itself may be gone
      roleTitle: v.string(),
      roleOptions: v.array(v.string()),
      terms: v.array(
        v.object({ label: v.string(), kind: v.union(v.literal("target"), v.literal("decoy")) }),
      ),
      missingTerms: v.array(v.string()),
      expiresAt: v.number(), // until then the two versions can be compared
    }),
  ),
  handler: async (ctx, { ownerKey }) => {
    const resume = await userPageOf(ctx, ownerKey);
    if (resume === null) return null;
    return {
      postingId: resume.postingId ?? null,
      roleTitle: resume.roleOptions[resume.roleAnswer] ?? "",
      roleOptions: resume.roleOptions,
      terms: (await termsOf(ctx, resume._id)).flatMap(({ label, kind }) =>
        kind === "extra" ? [] : [{ label, kind }],
      ),
      missingTerms: resume.missingTerms,
      expiresAt: resume.expiresAt,
    };
  },
});

export const forReview = query({
  args: { slug: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      kind: v.union(v.literal("demo"), v.literal("user")),
    }),
  ),
  handler: async (ctx, { slug }) => {
    const resume = await ctx.db
      .query("resumes")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    if (resume === null || resume.expiresAt <= Date.now()) return null;
    return { kind: resume.kind };
  },
});

export const demos = query({
  args: {},
  returns: v.array(v.object({ slug: v.string(), title: v.string() })),
  handler: async (ctx) => {
    const stored = await ctx.db
      .query("resumes")
      .withIndex("by_kind", (q) => q.eq("kind", "demo"))
      .take(MOST_DEMOS);
    const slugs = new Set(stored.map((resume) => resume.slug));
    return demoPages
      .filter((page) => slugs.has(page.slug))
      .map(({ slug, title }) => ({ slug, title }));
  },
});

/** A demo's page image, by its slug or by the ticket of a reviewer who has answered. */
export const pageImage = internalQuery({
  args: { by: v.union(v.literal("demo"), v.literal("ticket")), key: v.string() },
  returns: v.union(v.id("_storage"), v.null()),
  handler: async (ctx, { by, key }) => {
    let resume: Doc<"resumes"> | null;
    if (by === "demo") {
      resume = await ctx.db
        .query("resumes")
        .withIndex("by_slug", (q) => q.eq("slug", key))
        .unique();
    } else {
      const look = await ctx.db
        .query("looks")
        .withIndex("by_ticket", (q) => q.eq("ticket", key))
        .unique();
      if (look?.state !== "answered") return null;
      resume = await ctx.db.get("resumes", look.resumeId);
    }
    return resume?.kind === "demo" ? resume.pageStorageId : null;
  },
});

// The page and its image go first, in one transaction: from then on no link reaches them.
async function deletePage(ctx: MutationCtx, resume: Doc<"resumes">): Promise<void> {
  await ctx.db.delete("resumes", resume._id);
  await deleteFile(ctx, resume.pageStorageId);
  if (resume.postingId !== undefined) await deletePastedPosting(ctx, resume.postingId);
  await ctx.scheduler.runAfter(0, internal.resumes.clearPage, { resumeId: resume._id });
}

// A posting read from a link is public and may be shared. A pasted one goes with its last page.
async function deletePastedPosting(ctx: MutationCtx, postingId: Id<"postings">): Promise<void> {
  const posting = await ctx.db.get("postings", postingId);
  if (posting?.source !== "pasted") return;
  const otherPage = await ctx.db
    .query("resumes")
    .withIndex("by_postingId", (q) => q.eq("postingId", postingId))
    .first();
  if (otherPage === null) await ctx.db.delete("postings", postingId);
}

/** Runs a day after a posting was pasted. Keeps it when a page uses it. */
export const clearUnusedPosting = internalMutation({
  args: { postingId: v.id("postings") },
  returns: v.null(),
  handler: async (ctx, { postingId }) => {
    await deletePastedPosting(ctx, postingId);
    return null;
  },
});

export const remove = mutation({
  args: { ownerKey: v.string() },
  returns: v.null(),
  handler: async (ctx, { ownerKey }): Promise<null> => {
    const resume = await ctx.db
      .query("resumes")
      .withIndex("by_ownerKey", (q) => q.eq("ownerKey", ownerKey))
      .unique();
    if (resume === null) return null;
    if (resume.kind === "demo") throw new ConvexError("Example pages cannot be deleted.");
    await deletePage(ctx, resume);
    return null;
  },
});

/** Deletes everything that belonged to a deleted page, one batch at a time. */
export const clearPage = internalMutation({
  args: { resumeId: v.id("resumes") },
  returns: v.null(),
  handler: async (ctx, { resumeId }): Promise<null> => {
    const answers = await ctx.db
      .query("answers")
      .withIndex("by_resumeId", (q) => q.eq("resumeId", resumeId))
      .take(ANSWER_BATCH);
    for (const answer of answers) {
      await uncountFinishedLook(ctx, answer);
      await ctx.db.delete("answers", answer._id);
    }

    const looks = await ctx.db
      .query("looks")
      .withIndex("by_resumeId_and_state", (q) => q.eq("resumeId", resumeId))
      .take(LOOK_BATCH);
    for (const look of looks) await ctx.db.delete("looks", look._id);

    const films = await ctx.db
      .query("verdicts")
      .withIndex("by_resumeId", (q) => q.eq("resumeId", resumeId))
      .take(FILM_BATCH);
    for (const film of films) {
      if (film.videoStorageId !== undefined) await deleteFile(ctx, film.videoStorageId);
      await ctx.db.delete("verdicts", film._id);
    }

    const terms = await ctx.db
      .query("terms")
      .withIndex("by_resumeId", (q) => q.eq("resumeId", resumeId))
      .take(MOST_TERMS);
    for (const term of terms) await ctx.db.delete("terms", term._id);

    const hasMoreRooms = await clearRooms(ctx, resumeId);

    const mayHaveMore =
      hasMoreRooms ||
      answers.length === ANSWER_BATCH ||
      looks.length === LOOK_BATCH ||
      films.length === FILM_BATCH ||
      terms.length === MOST_TERMS;
    if (mayHaveMore) await ctx.scheduler.runAfter(0, internal.resumes.clearPage, { resumeId });
    return null;
  },
});

/** Demo pages carry an expiry far in the future, so this never meets one. */
export const purgeExpired = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx): Promise<null> => {
    const expired = await ctx.db
      .query("resumes")
      .withIndex("by_expiresAt", (q) => q.lte("expiresAt", Date.now()))
      .take(EXPIRED_BATCH);
    const userPages = expired.filter((resume) => resume.kind === "user");
    for (const resume of userPages) await deletePage(ctx, resume);
    if (expired.length === EXPIRED_BATCH && userPages.length > 0) {
      await ctx.scheduler.runAfter(0, internal.resumes.purgeExpired, {});
    }
    return null;
  },
});

/**
 * Deletes uploads that never became a page or a film: refused, abandoned or orphaned.
 * Runs every two hours over the last three days, one batch at a time, oldest first.
 */
export const sweepUploads = internalMutation({
  args: { after: v.optional(v.number()) },
  returns: v.null(),
  handler: async (ctx, { after }): Promise<null> => {
    const now = Date.now();
    const files = await ctx.db.system
      .query("_storage")
      .withIndex("by_creation_time", (q) =>
        q
          .gt("_creationTime", after ?? now - SWEEP_FROM_MS)
          .lt("_creationTime", now - SWEEP_UNTIL_MS),
      )
      .take(FILE_BATCH);
    for (const file of files) {
      if (!(await isUsed(ctx, file._id))) await ctx.storage.delete(file._id);
    }
    const last = files.at(-1);
    if (last !== undefined && files.length === FILE_BATCH) {
      await ctx.scheduler.runAfter(0, internal.resumes.sweepUploads, {
        after: last._creationTime,
      });
    }
    return null;
  },
});

async function isUsed(ctx: MutationCtx, storageId: Id<"_storage">): Promise<boolean> {
  const page = await ctx.db
    .query("resumes")
    .withIndex("by_pageStorageId", (q) => q.eq("pageStorageId", storageId))
    .first();
  if (page !== null) return true;
  const film = await ctx.db
    .query("verdicts")
    .withIndex("by_videoStorageId", (q) => q.eq("videoStorageId", storageId))
    .first();
  return film !== null;
}

/** Clears postings read from links that no page can still show. Pasted ones go with their last page. */
export const clearOldPostings = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx): Promise<null> => {
    const cutoff = Date.now() - POSTING_LIFETIME_MS;
    const demos = await ctx.db
      .query("resumes")
      .withIndex("by_kind", (q) => q.eq("kind", "demo"))
      .take(MOST_DEMOS);
    const keep = new Set(demos.map((resume) => resume.postingId));

    const read = await ctx.db
      .query("postings")
      .withIndex("by_fetchedAt", (q) => q.gte("fetchedAt", 0).lt("fetchedAt", cutoff))
      .take(POSTING_BATCH);
    const neverRead = await ctx.db
      .query("postings")
      .withIndex("by_fetchedAt", (q) => q.eq("fetchedAt", undefined).lt("_creationTime", cutoff))
      .take(POSTING_BATCH);

    const old = [...read, ...neverRead].filter(
      (posting) => posting.source !== "pasted" && !keep.has(posting._id),
    );
    for (const posting of old) await ctx.db.delete("postings", posting._id);
    const mayHaveMore = read.length === POSTING_BATCH || neverRead.length === POSTING_BATCH;
    if (mayHaveMore && old.length > 0) {
      await ctx.scheduler.runAfter(0, internal.resumes.clearOldPostings, {});
    }
    return null;
  },
});
