// A room looks at one page together. The host's screen shows a code, everyone joins with a phone, and
// one press shows all of them the page at the same moment. Then the host's page fills in live.

import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { internal } from "./_generated/api";
import { internalMutation, mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { checkKey, enforceLimit } from "./limits.ts";
import { printedBy } from "./looks.ts";
import { termsOf } from "./results.ts";
import { boxValidator, printedValidator, seatStageValidator, termKindValidator } from "./schema.ts";
import { randomKey } from "../shared/randomKey.ts";

const ROOM_LASTS_MS = 3 * 60 * 60_000;
const CODE_LENGTH = 6; // short enough to type, and a billion of them
const MOST_SEATS = 60;
const ROOM_BATCH = 20;

/** Opens a room for an example, or for the caller's own page. */
export const open = mutation({
  args: {
    page: v.union(v.object({ slug: v.string() }), v.object({ ownerKey: v.string() })),
    guestKey: v.string(),
  },
  returns: v.object({ hostKey: v.string() }),
  handler: async (ctx, { page, guestKey }) => {
    await enforceLimit(ctx, "openRoom", guestKey);
    const resume = await pageToShow(ctx, page);
    if (resume === null || resume.expiresAt <= Date.now()) {
      throw new ConvexError("This page is no longer available.");
    }
    const hostKey = randomKey(32);
    const expiresAt = Math.min(resume.expiresAt, Date.now() + ROOM_LASTS_MS);
    const roomId = await ctx.db.insert("rooms", {
      code: randomKey(CODE_LENGTH),
      hostKey,
      resumeId: resume._id,
      expiresAt,
    });
    // Time passing runs no query again, so the screens hear of the end from a write.
    await ctx.scheduler.runAt(expiresAt, internal.rooms.close, { roomId });
    return { hostKey };
  },
});

export const join = mutation({
  args: { code: v.string(), reviewerKey: v.string() },
  returns: v.null(),
  handler: async (ctx, { code, reviewerKey }) => {
    const room = await roomByCode(ctx, code);
    if (room === null || room.expiresAt <= Date.now()) throw new ConvexError("This room is closed.");
    if ((await seatIn(ctx, room._id, reviewerKey)) !== null) return null;
    checkKey(reviewerKey);
    const place = await freePlace(ctx, room._id);
    if (place === null) throw new ConvexError(`This room is full. It takes ${MOST_SEATS} people.`);
    await ctx.db.insert("seats", { roomId: room._id, place, reviewerKey, stage: "waiting", termIds: [] });
    return null;
  },
});

/** Everyone who waits begins on hearing of this. */
export const start = mutation({
  args: { hostKey: v.string() },
  returns: v.null(),
  handler: async (ctx, { hostKey }) => {
    const room = await roomOfHost(ctx, hostKey);
    if (room === null || room.expiresAt <= Date.now()) throw new ConvexError("This room is closed.");
    if (room.startedAt === undefined) await ctx.db.patch("rooms", room._id, { startedAt: Date.now() });
    return null;
  },
});

/** The room goes, with who was in it. Their answers stay with the page, as after any other look. */
export const end = mutation({
  args: { hostKey: v.string() },
  returns: v.null(),
  handler: async (ctx, { hostKey }) => {
    const room = await roomOfHost(ctx, hostKey);
    if (room !== null) await deleteRoom(ctx, room._id);
    return null;
  },
});

export const forReader = query({
  args: { code: v.string(), reviewerKey: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      kind: v.union(v.literal("demo"), v.literal("user")),
      slug: v.union(v.string(), v.null()), // null until the host starts, so nobody looks early
      isSeated: v.boolean(),
    }),
  ),
  handler: async (ctx, { code, reviewerKey }) => {
    const room = await roomByCode(ctx, code);
    const resume = room === null ? null : await ctx.db.get("resumes", room.resumeId);
    if (room === null || resume === null) return null;
    return {
      kind: resume.kind,
      slug: room.startedAt === undefined ? null : resume.slug,
      isSeated: (await seatIn(ctx, room._id, reviewerKey)) !== null,
    };
  },
});

/** The big screen. Its address is in sight of the room, so what is on the page comes after the start. */
export const forHost = query({
  args: { hostKey: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      code: v.string(),
      kind: v.union(v.literal("demo"), v.literal("user")),
      slug: v.union(v.string(), v.null()),
      pageWidth: v.number(),
      pageHeight: v.number(),
      imageUrl: v.union(v.string(), v.null()), // null on demos too: /api/page?demo= serves those
      isStarted: v.boolean(),
      stages: v.array(seatStageValidator), // one for each person
      terms: v.array(
        v.object({
          termId: v.id("terms"),
          label: v.string(),
          kind: termKindValidator, // anything but a target only when somebody named it
          asked: v.boolean(),
          box: v.union(boxValidator, v.null()),
          named: v.number(), // people who named it from memory
        }),
      ),
      printed: v.array(printedValidator), // other words of a made-up page that somebody wrote
    }),
  ),
  handler: async (ctx, { hostKey }) => {
    const room = await roomOfHost(ctx, hostKey);
    const resume = room === null ? null : await ctx.db.get("resumes", room.resumeId);
    if (room === null || resume === null) return null;
    const seats = await seatsOf(ctx, room._id);
    const isStarted = room.startedAt !== undefined;
    const terms = isStarted ? await termsOf(ctx, resume._id) : [];
    const namedBy = (termId: Id<"terms">) => seats.filter((seat) => seat.termIds.includes(termId)).length;
    return {
      code: room.code,
      kind: resume.kind,
      slug: isStarted ? resume.slug : null,
      pageWidth: resume.pageWidth,
      pageHeight: resume.pageHeight,
      imageUrl: isStarted && resume.kind === "user" ? await ctx.storage.getUrl(resume.pageStorageId) : null,
      isStarted,
      stages: seats.map(({ stage }) => stage),
      terms: terms
        .map(({ _id, label, kind, asked, box }) => ({
          termId: _id, label, kind, asked, box: box ?? null, named: namedBy(_id),
        }))
        .filter(({ kind, named }) => kind === "target" || named > 0),
      printed: printedBy(
        resume,
        seats.flatMap(({ printed }) => printed ?? []),
        terms.filter(({ _id, kind }) => kind !== "decoy" && namedBy(_id) > 0),
      ),
    };
  },
});

/** Runs at the end of a room's time. The host may have closed it before. */
export const close = internalMutation({
  args: { roomId: v.id("rooms") },
  returns: v.null(),
  handler: async (ctx, { roomId }) => {
    if ((await ctx.db.get("rooms", roomId)) !== null) await deleteRoom(ctx, roomId);
    return null;
  },
});

/** Some time after a look: a phone that has left does not hold the words back for everyone. */
export const stopWaiting = internalMutation({
  args: { lookId: v.id("looks") },
  returns: v.null(),
  handler: async (ctx, { lookId }) => {
    const look = await ctx.db.get("looks", lookId);
    if (look === null || look.state === "answered") return null;
    await noteInRoom(ctx, look, { stage: look.remembered === undefined ? "away" : "done" });
    return null;
  },
});

/** Runs every hour, for rooms that nothing else has closed. */
export const clearOld = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx): Promise<null> => {
    const old = await ctx.db
      .query("rooms")
      .withIndex("by_expiresAt", (q) => q.lte("expiresAt", Date.now()))
      .take(ROOM_BATCH);
    for (const room of old) await deleteRoom(ctx, room._id);
    if (old.length === ROOM_BATCH) await ctx.scheduler.runAfter(0, internal.rooms.clearOld, {});
    return null;
  },
});

/** Deletes some rooms of a page that is going. True when there may be more. */
export async function clearRooms(ctx: MutationCtx, resumeId: Id<"resumes">): Promise<boolean> {
  const rooms = await ctx.db
    .query("rooms")
    .withIndex("by_resumeId", (q) => q.eq("resumeId", resumeId))
    .take(ROOM_BATCH);
  for (const room of rooms) await deleteRoom(ctx, room._id);
  return rooms.length === ROOM_BATCH;
}

/** The place of someone whose look begins in a room, or a sentence that says why there is none. */
export async function seatToLookFrom(
  ctx: MutationCtx,
  code: string,
  reviewerKey: string,
  resumeId: Id<"resumes">,
): Promise<Doc<"seats">> {
  const room = await roomByCode(ctx, code);
  if (room === null || room.expiresAt <= Date.now() || room.resumeId !== resumeId) throw new ConvexError("This room is closed.");
  if (room.startedAt === undefined) throw new ConvexError("The host has not started yet.");
  const seat = await seatIn(ctx, room._id, reviewerKey);
  if (seat === null) throw new ConvexError("Reload the page to join the room.");
  await ctx.db.patch("seats", seat._id, { stage: "waiting", termIds: [], printed: undefined, hasBegun: true });
  return seat; // as it was before
}

/** Shows on the host's screen how far a look is, when it was taken in a room. */
export async function noteInRoom(
  ctx: MutationCtx,
  { seatId }: Doc<"looks">,
  change: Partial<Pick<Doc<"seats">, "stage" | "termIds" | "printed">>,
): Promise<void> {
  if (seatId === undefined || (await ctx.db.get("seats", seatId)) === null) return;
  await ctx.db.patch("seats", seatId, change);
}

async function pageToShow(
  ctx: QueryCtx,
  page: { slug: string } | { ownerKey: string },
): Promise<Doc<"resumes"> | null> {
  if ("ownerKey" in page) {
    return await ctx.db
      .query("resumes")
      .withIndex("by_ownerKey", (q) => q.eq("ownerKey", page.ownerKey))
      .unique();
  }
  const resume = await ctx.db
    .query("resumes")
    .withIndex("by_slug", (q) => q.eq("slug", page.slug))
    .unique();
  return resume?.kind === "demo" ? resume : null; // the review link of a real page opens no room
}

async function roomByCode(ctx: QueryCtx, code: string): Promise<Doc<"rooms"> | null> {
  return await ctx.db
    .query("rooms")
    .withIndex("by_code", (q) => q.eq("code", code))
    .first();
}

async function roomOfHost(ctx: QueryCtx, hostKey: string): Promise<Doc<"rooms"> | null> {
  return await ctx.db
    .query("rooms")
    .withIndex("by_hostKey", (q) => q.eq("hostKey", hostKey))
    .unique();
}

async function seatsOf(ctx: QueryCtx, roomId: Id<"rooms">): Promise<Doc<"seats">[]> {
  return await ctx.db
    .query("seats")
    .withIndex("by_roomId_and_reviewerKey", (q) => q.eq("roomId", roomId))
    .take(MOST_SEATS);
}

/**
 * Starts at a random place and takes the first free one. Counting the seats instead would read all of
 * them, so everyone who joins at the same moment would have to try again after everyone else.
 */
async function freePlace(ctx: QueryCtx, roomId: Id<"rooms">): Promise<number | null> {
  const from = Math.floor(Math.random() * MOST_SEATS);
  for (let step = 0; step < MOST_SEATS; step++) {
    const place = (from + step) % MOST_SEATS;
    const taken = await ctx.db
      .query("seats")
      .withIndex("by_roomId_and_place", (q) => q.eq("roomId", roomId).eq("place", place))
      .first();
    if (taken === null) return place;
  }
  return null;
}

async function seatIn(
  ctx: QueryCtx,
  roomId: Id<"rooms">,
  reviewerKey: string,
): Promise<Doc<"seats"> | null> {
  return await ctx.db
    .query("seats")
    .withIndex("by_roomId_and_reviewerKey", (q) => q.eq("roomId", roomId).eq("reviewerKey", reviewerKey))
    .unique();
}

async function deleteRoom(ctx: MutationCtx, roomId: Id<"rooms">): Promise<void> {
  for (const seat of await seatsOf(ctx, roomId)) await ctx.db.delete("seats", seat._id);
  await ctx.db.delete("rooms", roomId);
}
