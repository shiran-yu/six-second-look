import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// Position on the page as fractions of its width and height.
export const boxValidator = v.object({
  x: v.number(),
  y: v.number(),
  width: v.number(),
  height: v.number(),
});

// Targets are on the page and tested. Decoys are tested and not on the page. Extras are on the page
// and not tested: they are only recognised when a reviewer names one from memory.
export const termKindValidator = v.union(
  v.literal("target"),
  v.literal("decoy"),
  v.literal("extra"),
);

// A stretch of the page from top to bottom, as fractions of its height.
export const stretchValidator = v.object({ top: v.number(), bottom: v.number() });

// Printed words of a made-up page with their places.
export const printedValidator = v.object({ key: v.string(), label: v.string(), boxes: v.array(boxValidator) });

// Printed words of a made-up page that follow one another, by number: see shared/printed.ts.
export const runValidator = v.object({ from: v.number(), to: v.number() });

// When something first came up in the first answer: see shared/replay.ts.
export const momentValidator = v.object({
  termId: v.optional(v.id("terms")),
  word: v.optional(v.number()),
  after: v.number(), // milliseconds since the look closed
});

export const callValidator = v.union(
  v.literal("yes"),
  v.literal("maybe"),
  v.literal("no"),
);

// How far one person in a room is.
export const seatStageValidator = v.union(
  v.literal("waiting"), // also while the page is on its way
  v.literal("looking"),
  v.literal("writing"),
  v.literal("locked"), // the first answer is in
  v.literal("away"), // nothing written for a while after the look, see rooms.stopWaiting
  v.literal("done"),
);

export default defineSchema({
  // One tested page. The page text never reaches the server, only the image and the terms.
  resumes: defineTable({
    kind: v.union(v.literal("demo"), v.literal("user")),
    slug: v.string(), // review link
    ownerKey: v.string(), // results link, secret
    guestKey: v.string(), // stands in for a missing network address in rate limits; on a demo, the version of the page
    roleOptions: v.array(v.string()),
    roleAnswer: v.number(), // index into roleOptions
    pageStorageId: v.id("_storage"),
    pageWidth: v.number(),
    pageHeight: v.number(),
    blurDataUrl: v.string(), // tiny unreadable thumbnail for the "where did you look" tap
    postingId: v.optional(v.id("postings")),
    missingTerms: v.array(v.string()), // the posting asks, and we did not find it on the page
    earlierVersions: v.optional(v.array(v.id("resumes"))), // newest first, some may be deleted
    expiresAt: v.number(),
  })
    .index("by_slug", ["slug"])
    .index("by_ownerKey", ["ownerKey"])
    .index("by_kind", ["kind"])
    .index("by_pageStorageId", ["pageStorageId"])
    .index("by_postingId", ["postingId"])
    .index("by_expiresAt", ["expiresAt"]),

  // What a reviewer can tap or name afterwards. Decoys catch careless tapping.
  terms: defineTable({
    resumeId: v.id("resumes"),
    label: v.string(),
    kind: termKindValidator,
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
    // The first answer, until the rest is in. It is set once, and only then are the terms sent.
    remembered: v.optional(v.string()),
    litTermIds: v.optional(v.array(v.id("terms"))), // named so far in the first answer, see live.ts
    litAt: v.optional(v.number()), // when that was last looked at
    printed: v.optional(v.array(runValidator)), // other words of a made-up page in the first answer
    moments: v.optional(v.array(momentValidator)),
    seatId: v.optional(v.id("seats")), // when the look was taken in a room
    spoken: v.optional(v.boolean()), // a token for the one spoken answer has been given
  })
    .index("by_ticket", ["ticket"])
    .index("by_resumeId_and_state", ["resumeId", "state"])
    .index("by_resumeId_and_reviewerKey", ["resumeId", "reviewerKey"]),

  // People who look at one page at the same moment, see rooms.ts. Gone after three hours.
  rooms: defineTable({
    code: v.string(), // in the link that everyone opens
    hostKey: v.string(), // in the address of the big screen, secret
    resumeId: v.id("resumes"),
    startedAt: v.optional(v.number()),
    expiresAt: v.number(),
  })
    .index("by_code", ["code"])
    .index("by_hostKey", ["hostKey"])
    .index("by_resumeId", ["resumeId"])
    .index("by_expiresAt", ["expiresAt"]),

  seats: defineTable({
    roomId: v.id("rooms"),
    place: v.optional(v.number()), // see rooms.freePlace
    reviewerKey: v.string(),
    stage: seatStageValidator,
    termIds: v.array(v.id("terms")), // named from memory, once the first answer is in
    printed: v.optional(v.array(runValidator)), // and on a made-up page its other words
    hasBegun: v.optional(v.boolean()), // the first look is not counted
    isPractice: v.optional(v.boolean()), // a made-up reader that takes no look, see rooms.sendPractice
  }).index("by_roomId_and_reviewerKey", ["roomId", "reviewerKey"])
    .index("by_roomId_and_place", ["roomId", "place"])
    .index("by_roomId_and_isPractice", ["roomId", "isPractice"]),

  answers: defineTable({
    resumeId: v.id("resumes"),
    lookId: v.optional(v.id("looks")), // absent on labelled sample answers
    isSample: v.boolean(),
    roleChoice: v.number(),
    remembered: v.optional(v.string()), // the reviewer's own words, kept for user pages only
    recalledTermIds: v.array(v.id("terms")), // terms of any kind named in `remembered`
    // Terms on the page that were only named in part. Not scored. Older answers and samples lack it.
    partlyTermIds: v.optional(v.array(v.id("terms"))),
    tappedTermIds: v.array(v.id("terms")),
    printed: v.optional(v.array(runValidator)), // on a made-up page: which of its words they wrote
    moments: v.optional(v.array(momentValidator)), // absent when nothing they named is on the page
    onScreen: v.optional(stretchValidator), // the part of the page the reviewer had on screen
    byRobot: v.optional(v.boolean()), // the test robot's answer on an example, see shared/robot.ts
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
    .index("by_urlKey_and_status", ["urlKey", "status"])
    .index("by_fetchedAt", ["fetchedAt"]),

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
