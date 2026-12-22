import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// Position on the page as fractions of its width and height.
export const boxValidator = v.object({
  x: v.number(),
  y: v.number(),
  width: v.number(),
  height: v.number(),
});

export const callValidator = v.union(
  v.literal("yes"),
  v.literal("maybe"),
  v.literal("no"),
);

export default defineSchema({
  // One tested page. The page text never reaches the server, only the image and the terms.
  resumes: defineTable({
    kind: v.union(v.literal("demo"), v.literal("user")),
    slug: v.string(), // review link
    ownerKey: v.string(), // results link, secret
    guestKey: v.string(),
    roleOptions: v.array(v.string()),
    roleAnswer: v.number(), // index into roleOptions
    pageStorageId: v.id("_storage"),
    pageWidth: v.number(),
    pageHeight: v.number(),
    blurDataUrl: v.string(), // tiny unreadable thumbnail for the "where did you look" tap
    postingId: v.optional(v.id("postings")),
    missingTerms: v.array(v.string()), // the posting asks, the page never says
    expiresAt: v.number(),
  })
    .index("by_slug", ["slug"])
    .index("by_ownerKey", ["ownerKey"])
    .index("by_kind", ["kind"])
    .index("by_pageStorageId", ["pageStorageId"])
    .index("by_postingId", ["postingId"])
    .index("by_expiresAt", ["expiresAt"]),

  // What a reviewer can tap afterwards. Decoys are not on the page: they measure guessing.
  terms: defineTable({
    resumeId: v.id("resumes"),
    label: v.string(),
    kind: v.union(v.literal("target"), v.literal("decoy")),
    asked: v.boolean(), // the job posting asks for it
    box: v.optional(boxValidator),
  }).index("by_resumeId", ["resumeId"]),

  // One reviewer's exposure: ready -> open -> closed -> answered.
  looks: defineTable({
    resumeId: v.id("resumes"),
    ticket: v.string(), // serves the page image once
    reviewerKey: v.string(),
    state: v.union(
      v.literal("ready"),
      v.literal("open"),
      v.literal("closed"),
      v.literal("answered"),
    ),
    chipOrder: v.array(v.id("terms")),
    openedAt: v.optional(v.number()),
    closesAt: v.optional(v.number()),
    isRetry: v.optional(v.boolean()), // this person has opened the page before
  })
    .index("by_ticket", ["ticket"])
    .index("by_resumeId_and_state", ["resumeId", "state"])
    .index("by_resumeId_and_reviewerKey", ["resumeId", "reviewerKey"]),

  answers: defineTable({
    resumeId: v.id("resumes"),
    lookId: v.optional(v.id("looks")), // absent on labelled sample answers
    isSample: v.boolean(),
    roleChoice: v.number(),
    remembered: v.optional(v.string()), // the reviewer's own words, kept for user pages only
    recalledTermIds: v.array(v.id("terms")), // targets named in `remembered`
    tappedTermIds: v.array(v.id("terms")),
    glance: v.object({ x: v.number(), y: v.number() }),
    call: callValidator,
    score: v.number(), // hit rate minus false alarm rate, -1 to 1
  })
    .index("by_resumeId", ["resumeId"])
    .index("by_lookId", ["lookId"]),

  // A job posting read by Firecrawl, shared by everyone who pastes the same URL.
  postings: defineTable({
    urlKey: v.string(),
    url: v.optional(v.string()), // absent when the text was pasted
    status: v.union(
      v.literal("reading"),
      v.literal("ready"),
      v.literal("failed"),
    ),
    source: v.optional(
      v.union(v.literal("jsonld"), v.literal("markdown"), v.literal("pasted")),
    ),
    title: v.optional(v.string()),
    employer: v.optional(v.string()),
    terms: v.array(v.string()),
    error: v.optional(v.string()),
    fetchedAt: v.optional(v.number()),
  })
    .index("by_urlKey", ["urlKey"])
    .index("by_fetchedAt", ["fetchedAt"]),

  // A spoken "what do you remember". The recording goes once AssemblyAI returns the words, the row
  // when the answer is given.
  voiceNotes: defineTable({
    lookId: v.id("looks"),
    storageId: v.optional(v.id("_storage")),
    status: v.union(
      v.literal("transcribing"),
      v.literal("ready"),
      v.literal("failed"),
    ),
    transcript: v.optional(v.string()),
    error: v.optional(v.string()),
  }).index("by_lookId", ["lookId"]),

  // Hedra renders of the summary. Rows exist only for real, funded jobs.
  verdicts: defineTable({
    resumeId: v.id("resumes"),
    script: v.string(),
    status: v.union(
      v.literal("speaking"),
      v.literal("filming"),
      v.literal("ready"),
      v.literal("failed"),
    ),
    jobId: v.optional(v.string()),
    videoStorageId: v.optional(v.id("_storage")),
    error: v.optional(v.string()),
  })
    .index("by_resumeId", ["resumeId"])
    .index("by_videoStorageId", ["videoStorageId"]),
});
