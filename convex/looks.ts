import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { enforceLimit } from "./limits.ts";
import { arrivalValidator, arrivalsOf, countFinishedLook, namedInPart, termsOf, uncountFinishedLook, wasReached } from "./results.ts";
import { noteInRoom, seatToLookFrom } from "./rooms.ts";
import { randomKey } from "../shared/randomKey.ts";
import { ROBOT_REVIEWER_KEY } from "../shared/robot.ts";
import { demoPrint } from "../shared/demo/print.ts";
import { countWritten, earlierPlaceOf, joinRuns, printedPlaces, writtenRuns } from "../shared/printed.ts";
import { timeOfRun, withNew } from "../shared/replay.ts";
import { boxValidator, callValidator, printedValidator, stretchValidator, termKindValidator } from "./schema.ts";
import { ALREADY_LOOKED, SAW_EARLIER_VERSION } from "../shared/refusals.ts";
import { partlyNamed, recalledTerms, scoreAnswer } from "../shared/score.ts";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

const EXPOSURE_MS = 7_500; // six seconds on screen, the rest for the image to arrive
const RETRY_WINDOW_MS = MINUTE; // for a page image that never arrived
export const ANSWER_WINDOW_MS = 15 * MINUTE;
const ROOM_WAITS_MS = 3 * MINUTE; // for the answers of one phone, which may have left
const ABANDONED_AFTER_MS = DAY;
const ABANDONED_SEARCH_MS = 3 * DAY;
const ABANDONED_BATCH = 200;
const MOST_REMEMBERED_CHARACTERS = 2_000;

/** Called by the image route. The first caller gets the page, everyone after gets null. */
export const open = internalMutation({
  args: { ticket: v.string() },
  returns: v.union(v.null(), v.object({ storageId: v.id("_storage") })),
  handler: async (ctx, { ticket }): Promise<{ storageId: Id<"_storage"> } | null> => {
    const look = await lookByTicket(ctx, ticket);
    if (look === null || look.state !== "ready") return null;
    const openedAt = Date.now();
    const resume = await ctx.db.get("resumes", look.resumeId);
    if (resume === null || resume.expiresAt <= openedAt) return null;

    const closesAt = openedAt + EXPOSURE_MS;
    await ctx.db.patch("looks", look._id, { state: "open", openedAt, closesAt });
    await ctx.scheduler.runAt(closesAt, internal.looks.close, { lookId: look._id });
    await noteInRoom(ctx, look, { stage: "looking" });
    return { storageId: resume.pageStorageId };
  },
});

export const close = internalMutation({
  args: { lookId: v.id("looks") },
  returns: v.null(),
  handler: async (ctx, { lookId }) => {
    const look = await ctx.db.get("looks", lookId);
    if (look?.state !== "open") return null;
    await ctx.db.patch("looks", lookId, { state: "closed" });
    await noteInRoom(ctx, look, { stage: "writing" });
    if (look.seatId !== undefined) {
      await ctx.scheduler.runAfter(ROOM_WAITS_MS, internal.rooms.stopWaiting, { lookId });
    }
    return null;
  },
});

/** Takes the first answer, what was remembered without help. It cannot be changed afterwards. */
export const recall = mutation({
  args: { ticket: v.string(), remembered: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const look = await lookToAnswer(ctx, args.ticket);
    if (look.remembered !== undefined) return null;
    const remembered = args.remembered.trim();
    if (remembered.length > MOST_REMEMBERED_CHARACTERS) {
      throw new ConvexError("That is a lot to remember. Keep it under 2,000 characters.");
    }
    const { isSame: _, ...lit } = await litBy(ctx, look, remembered);
    await ctx.db.patch("looks", look._id, { remembered, ...lit });
    // After the time the room waits, the other questions of this phone hold nobody up.
    const isLate = look.closesAt !== undefined && Date.now() > look.closesAt + ROOM_WAITS_MS;
    await noteInRoom(ctx, look, { stage: isLate ? "done" : "locked", termIds: lit.litTermIds, printed: lit.printed });
    return null;
  },
});

export const begin = mutation({
  args: { slug: v.string(), reviewerKey: v.string(), roomCode: v.optional(v.string()) },
  returns: v.object({ ticket: v.string() }),
  handler: async (ctx, { slug, reviewerKey, roomCode }) => {
    const resume = await ctx.db
      .query("resumes")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    if (resume === null || resume.expiresAt <= Date.now()) {
      throw new ConvexError("This page is no longer available.");
    }

    // Only the newest look can be unanswered, because every new one replaces it.
    const previous = await newestLook(ctx, resume._id, reviewerKey);
    // Everyone in a room begins at once and would wait for one counter, so the first look goes free.
    const seat = roomCode === undefined ? null : await seatToLookFrom(ctx, roomCode, reviewerKey, resume._id);
    if (seat === null || seat.hasBegun === true) await enforceLimit(ctx, "beginLook", reviewerKey);
    if (previous !== null) {
      const isOver =
        previous.state === "answered" ||
        previous.litAt !== undefined || // on a real page the browser has reached the questions
        (previous.closesAt !== undefined &&
          (previous.isRetry === true || Date.now() > previous.closesAt + RETRY_WINDOW_MS));
      if (isOver && resume.kind === "user") {
        throw new ConvexError(ALREADY_LOOKED);
      }
      if (previous.state !== "answered") {
        await noteInRoom(ctx, previous, { stage: "waiting", termIds: [], printed: undefined });
        await ctx.db.delete("looks", previous._id);
      }
    }
    for (const earlierId of resume.earlierVersions ?? []) {
      const look = await newestLook(ctx, earlierId, reviewerKey);
      if (look !== null && hasSeenPage(look)) {
        throw new ConvexError(SAW_EARLIER_VERSION);
      }
    }

    const tested = (await termsOf(ctx, resume._id)).filter((term) => term.kind !== "extra");
    const ticket = randomKey(32);
    await ctx.db.insert("looks", {
      resumeId: resume._id,
      ticket,
      reviewerKey,
      state: "ready",
      chipOrder: shuffled(tested.map((term) => term._id)),
      ...(seat === null ? {} : { seatId: seat._id }),
      isRetry: previous?.closesAt !== undefined || previous?.isRetry === true,
    });
    return { ticket };
  },
});

export const state = query({
  args: { ticket: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      kind: v.union(v.literal("demo"), v.literal("user")),
      state: v.union(
        v.literal("ready"),
        v.literal("open"),
        v.literal("closed"),
        v.literal("answered"),
      ),
      closesAt: v.union(v.number(), v.null()),
      remembered: v.union(v.string(), v.null()), // null while the first question is open
      hasSpoken: v.boolean(), // the one spoken answer is used
    }),
  ),
  handler: async (ctx, { ticket }) => {
    const look = await lookByTicket(ctx, ticket);
    const resume = look === null ? null : await ctx.db.get("resumes", look.resumeId);
    if (look === null || resume === null) return null;
    return {
      kind: resume.kind,
      state: look.state,
      closesAt: look.closesAt ?? null,
      remembered: look.remembered ?? null,
      hasSpoken: look.spoken === true,
    };
  },
});

/** The questions that give things away. Null until the first answer is in. */
export const questions = query({
  args: { ticket: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      roleOptions: v.array(v.string()),
      blurDataUrl: v.string(),
      pageWidth: v.number(),
      pageHeight: v.number(),
      chips: v.array(v.object({ termId: v.id("terms"), label: v.string() })),
    }),
  ),
  handler: async (ctx, { ticket }) => {
    const look = await lookByTicket(ctx, ticket);
    if (look?.state !== "closed" || look.remembered === undefined) return null;
    const resume = await ctx.db.get("resumes", look.resumeId);
    if (resume === null) return null;

    const labels = new Map(
      (await termsOf(ctx, resume._id)).map((term) => [term._id, term.label] as const),
    );
    return {
      roleOptions: resume.roleOptions,
      blurDataUrl: resume.blurDataUrl,
      pageWidth: resume.pageWidth,
      pageHeight: resume.pageHeight,
      chips: look.chipOrder.flatMap((termId) => {
        const label = labels.get(termId);
        return label === undefined ? [] : [{ termId, label }];
      }),
    };
  },
});

export const answer = mutation({
  args: {
    ticket: v.string(),
    roleChoice: v.number(),
    tappedTermIds: v.array(v.id("terms")),
    onScreen: v.optional(stretchValidator), // absent after a reload, which forgets it
    glance: v.object({ x: v.number(), y: v.number() }),
    call: callValidator,
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const look = await lookToAnswer(ctx, args.ticket);
    const { remembered } = look;
    if (remembered === undefined) throw new ConvexError("Answer the first question first.");
    const resume = await ctx.db.get("resumes", look.resumeId);
    if (resume === null) throw new ConvexError("This page is no longer available.");

    if (resume.roleOptions[args.roleChoice] === undefined) {
      throw new ConvexError("Pick one of the jobs in the list.");
    }
    if (!isFraction(args.glance.x) || !isFraction(args.glance.y)) {
      throw new ConvexError("Tap a spot on the page.");
    }
    const { onScreen } = args;
    if (
      onScreen !== undefined &&
      !(isFraction(onScreen.top) && isFraction(onScreen.bottom) && onScreen.top < onScreen.bottom)
    ) {
      throw new ConvexError("We lost track of how far you scrolled. Reload and answer again.");
    }
    const shown = new Set(look.chipOrder);
    if (args.tappedTermIds.some((termId) => !shown.has(termId))) {
      throw new ConvexError("One of those answers belongs to another page. Reload and try again.");
    }

    const stored = await termsOf(ctx, resume._id);
    // Nobody remembers what was never on their screen, so such a pick is a guess and is not kept.
    const unseen = new Set(stored.filter((term) => !wasReached(term, args)).map((term) => term._id));
    const tappedTermIds = [...new Set(args.tappedTermIds)].filter((termId) => !unseen.has(termId));
    const terms = stored.map((term) => ({
      id: term._id,
      label: term.label,
      kind: term.kind,
    }));
    const recalled = new Set(remembered === "" ? [] : recalledTerms(remembered, terms));
    const recalledTermIds = terms.filter(({ id }) => recalled.has(id)).map(({ id }) => id);
    // A part of an absent term is no wrong pick, so it is not kept.
    const partly = new Set(remembered === "" ? [] : partlyNamed(remembered, terms));
    const partlyTermIds = terms.filter(({ id, kind }) => kind === "target" && partly.has(id)).map(({ id }) => id);
    // What they took back is not played back.
    const moments = (look.moments ?? []).filter(({ termId }) => termId === undefined || recalled.has(termId));
    const { score } = scoreAnswer({ terms, tappedIds: tappedTermIds, recalledIds: recalledTermIds });

    const isByRobot = resume.kind === "demo" && look.reviewerKey === ROBOT_REVIEWER_KEY;
    if (resume.kind === "demo") await deleteEarlierAnswer(ctx, look);
    const answerId = await ctx.db.insert("answers", {
      resumeId: resume._id,
      lookId: look._id,
      isSample: false,
      roleChoice: args.roleChoice,
      // Only an owner may read these words, and only a user page has one.
      ...(remembered === "" || resume.kind === "demo" ? {} : { remembered }),
      recalledTermIds,
      partlyTermIds,
      tappedTermIds,
      ...(look.printed === undefined ? {} : { printed: look.printed }),
      ...(moments.length === 0 ? {} : { moments }),
      ...(onScreen === undefined ? {} : { onScreen }),
      ...(isByRobot ? { byRobot: true } : {}),
      glance: args.glance,
      call: args.call,
      score,
    });
    await ctx.db.patch("looks", look._id, {
      state: "answered",
      remembered: undefined,
      litTermIds: undefined,
      litAt: undefined,
      printed: undefined,
      moments: undefined,
    });
    await noteInRoom(ctx, look, { stage: "done" });
    await countFinishedLook(ctx, answerId);
    return null;
  },
});

export const reveal = query({
  args: { ticket: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      answerId: v.id("answers"),
      kind: v.union(v.literal("demo"), v.literal("user")),
      slug: v.string(),
      roleCorrect: v.boolean(),
      roleAnswer: v.string(),
      score: v.number(),
      targets: v.number(),
      hits: v.number(),
      falseAlarms: v.number(),
      terms: v.array(
        v.object({
          termId: v.id("terms"),
          label: v.string(),
          kind: termKindValidator, // an extra only when it was named
          asked: v.boolean(),
          box: v.union(boxValidator, v.null()),
          tapped: v.boolean(),
          recalled: v.boolean(),
          partly: v.boolean(), // named in part, and not picked
          reached: v.boolean(), // false when its place was never on screen
        }),
      ),
      printed: v.array(printedValidator), // other words of a made-up page that they wrote
      arrivals: v.array(arrivalValidator), // on an example, when each of these was first named
      glance: v.object({ x: v.number(), y: v.number() }),
      call: callValidator,
      words: v.union(v.null(), v.object({ written: v.number(), all: v.number() })), // null on a real page
      openedAt: v.union(v.number(), v.null()), // null on a real page
      closesAt: v.union(v.number(), v.null()), // null on a real page
      pageWidth: v.number(),
      pageHeight: v.number(),
    }),
  ),
  handler: async (ctx, { ticket }) => {
    const look = await lookByTicket(ctx, ticket);
    if (look === null || look.state !== "answered") return null;
    const resume = await ctx.db.get("resumes", look.resumeId);
    const given = await ctx.db
      .query("answers")
      .withIndex("by_lookId", (q) => q.eq("lookId", look._id))
      .unique();
    if (resume === null || given === null) return null;

    const tapped = new Set(given.tappedTermIds);
    const recalled = new Set(given.recalledTermIds);
    const terms = (await termsOf(ctx, resume._id)).filter(
      (term) => term.kind !== "extra" || recalled.has(term._id),
    );
    const { targets, hits, falseAlarms } = scoreAnswer({
      terms: terms.map((term) => ({ id: term._id, kind: term.kind })),
      tappedIds: given.tappedTermIds,
      recalledIds: given.recalledTermIds,
    });
    const print = printOf(resume);
    const shown = terms.filter(({ _id, kind }) => kind !== "decoy" && (recalled.has(_id) || tapped.has(_id)));
    const printed = printedBy(resume, given.printed, shown);
    return {
      answerId: given._id,
      kind: resume.kind,
      slug: resume.slug,
      roleCorrect: given.roleChoice === resume.roleAnswer,
      roleAnswer: resume.roleOptions[resume.roleAnswer] ?? "",
      score: given.score,
      targets,
      hits,
      falseAlarms,
      terms: terms.map((term) => ({
        termId: term._id,
        label: term.label,
        kind: term.kind,
        asked: term.asked,
        box: term.box ?? null,
        tapped: tapped.has(term._id),
        recalled: recalled.has(term._id),
        partly: namedInPart(term, given),
        reached: wasReached(term, given),
      })),
      printed,
      arrivals:
        resume.kind === "user"
          ? []
          : [
              ...arrivalsOf(given),
              ...printed.flatMap(({ key }) => {
                const [from = 0, to = 0] = key.split("-").map(Number);
                const after = timeOfRun(given.moments ?? [], from, to);
                return after === null ? [] : [{ id: key, after }];
              }),
            ],
      glance: given.glance,
      call: given.call,
      words: print === undefined ? null : countWritten(print, given.printed ?? []),
      openedAt: resume.kind === "demo" ? (look.openedAt ?? null) : null,
      closesAt: resume.kind === "demo" ? (look.closesAt ?? null) : null,
      pageWidth: resume.pageWidth,
      pageHeight: resume.pageHeight,
    };
  },
});

/**
 * Clears looks that were never answered. Runs daily, so three days back misses none.
 * A user page keeps the looks that were opened, so that nobody gets a second first look.
 */
export const clearAbandoned = internalMutation({
  args: { after: v.optional(v.number()) },
  returns: v.null(),
  handler: async (ctx, { after }): Promise<null> => {
    const now = Date.now();
    const looks = await ctx.db
      .query("looks")
      .withIndex("by_creation_time", (q) =>
        q
          .gt("_creationTime", after ?? now - ABANDONED_SEARCH_MS)
          .lt("_creationTime", now - ABANDONED_AFTER_MS),
      )
      .take(ABANDONED_BATCH);
    for (const look of looks) {
      if (look.state === "answered") continue;
      const resume = await ctx.db.get("resumes", look.resumeId);
      if (hasSeenPage(look) && resume?.kind === "user") {
        await ctx.db.patch("looks", look._id, { remembered: undefined, litTermIds: undefined, litAt: undefined, moments: undefined });
      } else {
        await ctx.db.delete("looks", look._id);
      }
    }
    const last = looks.at(-1);
    if (last !== undefined && looks.length === ABANDONED_BATCH) {
      await ctx.scheduler.runAfter(0, internal.looks.clearAbandoned, {
        after: last._creationTime,
      });
    }
    return null;
  },
});

/** What the owner sees of the first answer while it is being given: see live.ts. */
export async function litBy(ctx: QueryCtx, look: Doc<"looks">, written: string, isSpeaking = false) {
  const words = written.slice(0, MOST_REMEMBERED_CHARACTERS);
  const stored = await termsOf(ctx, look.resumeId);
  const terms = stored.map(({ _id, label }) => ({ id: _id, label }));
  const named = new Set(words === "" ? [] : recalledTerms(words, terms));
  let litTermIds = terms.filter(({ id }) => named.has(id)).map(({ id }) => id);
  const resume = await ctx.db.get("resumes", look.resumeId);
  const print = resume === null ? undefined : printOf(resume);
  let printed = print === undefined ? undefined : writtenRuns(words, print);
  // Words still being heard change back and forth, so what is lit stays lit until they are final.
  if (isSpeaking) {
    litTermIds = [...new Set([...(look.litTermIds ?? []), ...litTermIds])];
    if (print !== undefined) printed = joinRuns(look.printed ?? [], printed ?? [], print);
  }
  const isSame =
    litTermIds.join() === (look.litTermIds ?? []).join() &&
    JSON.stringify(printed ?? []) === JSON.stringify(look.printed ?? []);
  const now = Date.now();
  const onPage = stored.filter(({ _id, kind }) => kind !== "decoy" && litTermIds.includes(_id));
  const moments = withNew(
    look.moments ?? [],
    onPage.map(({ _id }) => _id),
    print === undefined
      ? []
      : (printed ?? []).map((run) => ({ ...run, movedFrom: earlierPlaceOf(run, look.printed ?? [], print) })),
    Math.max(0, now - (look.closesAt ?? now)),
  );
  return { litTermIds, litAt: now, moments, ...(printed === undefined ? {} : { printed }), isSame };
}

/** The words of a made-up page. The server never has those of a real one. */
export function printOf({ kind, slug }: Doc<"resumes">) {
  return kind === "demo" ? demoPrint[slug] : undefined;
}

/** The words that one or more people wrote and that are on a made-up page, without those that a shown term covers. */
export function printedBy(resume: Doc<"resumes">, runs: Doc<"looks">["printed"], shown: Doc<"terms">[]) {
  const print = printOf(resume);
  return print === undefined ? [] : printedPlaces(print, joinRuns([], runs ?? [], print), shown);
}

/** Storage refuses to delete a file that is already gone. */
export async function deleteFile(ctx: MutationCtx, storageId: Id<"_storage">): Promise<void> {
  if ((await ctx.db.system.get("_storage", storageId)) !== null) {
    await ctx.storage.delete(storageId);
  }
}

/** One browser is one answer on a demo, so a new answer takes the place of the earlier one. */
async function deleteEarlierAnswer(ctx: MutationCtx, look: Doc<"looks">): Promise<void> {
  const looks = await ctx.db
    .query("looks")
    .withIndex("by_resumeId_and_reviewerKey", (q) =>
      q.eq("resumeId", look.resumeId).eq("reviewerKey", look.reviewerKey),
    )
    .take(10);
  for (const earlier of looks) {
    if (earlier._id === look._id) continue;
    const given = await ctx.db
      .query("answers")
      .withIndex("by_lookId", (q) => q.eq("lookId", earlier._id))
      .unique();
    if (given !== null) {
      await uncountFinishedLook(ctx, given);
      await ctx.db.delete("answers", given._id);
    }
    await ctx.db.delete("looks", earlier._id);
  }
}

export async function lookByTicket(ctx: QueryCtx, ticket: string): Promise<Doc<"looks"> | null> {
  return await ctx.db
    .query("looks")
    .withIndex("by_ticket", (q) => q.eq("ticket", ticket))
    .unique();
}

/** The look this ticket may answer now. */
export async function lookToAnswer(ctx: QueryCtx, ticket: string): Promise<Doc<"looks">> {
  const look = await lookByTicket(ctx, ticket);
  if (look === null) {
    throw new ConvexError("This look has ended. Open the link again to start a new one.");
  }
  if (look.state === "answered") throw new ConvexError("You have already answered.");
  if (look.state !== "closed" || look.closesAt === undefined) {
    throw new ConvexError("The questions open when the six seconds are over.");
  }
  if (Date.now() > look.closesAt + ANSWER_WINDOW_MS) {
    throw new ConvexError("It has been more than 15 minutes since you saw the page. This look is over.");
  }
  return look;
}

async function newestLook(
  ctx: QueryCtx,
  resumeId: Id<"resumes">,
  reviewerKey: string,
): Promise<Doc<"looks"> | null> {
  return await ctx.db
    .query("looks")
    .withIndex("by_resumeId_and_reviewerKey", (q) =>
      q.eq("resumeId", resumeId).eq("reviewerKey", reviewerKey),
    )
    .order("desc")
    .first();
}

function hasSeenPage(look: Doc<"looks">): boolean {
  return look.state !== "ready" || look.isRetry === true;
}

function shuffled<Item>(items: readonly Item[]): Item[] {
  return items
    .map((item) => ({ item, position: Math.random() }))
    .sort((first, second) => first.position - second.position)
    .map(({ item }) => item);
}

function isFraction(value: number): boolean {
  return value >= 0 && value <= 1;
}
