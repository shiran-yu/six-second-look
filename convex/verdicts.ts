// A short film of the summary, spoken by a drawn, fictional presenter and rendered by Hedra.
// Hedra bills a prepaid wallet, so the balance is read before anything that could cost money.

import { ConvexError, v } from "convex/values";
import { verdictFor } from "../shared/verdict.ts";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { action, env, internalAction, internalMutation, internalQuery, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { enforceLimit } from "./limits.ts";
import { deleteFile } from "./looks.ts";

const HEDRA = "https://api.hedra.com/v3";
// The most each step may cost: 59 words are 12 cents of speech and 30 slow seconds at 2.5 cents.
const SPEECH = { model: "elevenlabs-flash-v2", mostDollars: 0.15 };
const FILM = { model: "hedra-avatar", mostDollars: 0.75 };
const FILM_BUDGET_DOLLARS = 0.9; // both steps together
const VOICE_ID = "voice_01df7902-ef79-4ac0-8f5a-93beb81e04ca"; // Sarah, from the public voice list

const COULD_NOT_FILM = "Hedra could not make the film.";
const NO_ANSWER = "Hedra did not answer. Try again in a minute.";
const ALREADY_FILMED = "This page has already had its one film.";
const RESULTS_DELETED = "These results have been deleted.";
const GIVE_UP_AFTER_MS = 25 * 60 * 1000;

const POLLING = {
  speaking: { everyMs: 3_000, mostPolls: 60 },
  filming: { everyMs: 10_000, mostPolls: 120 },
};

const stageValidator = v.union(v.literal("speaking"), v.literal("filming"));

async function resumeOf(ctx: QueryCtx, ownerKey: string) {
  return await ctx.db
    .query("resumes")
    .withIndex("by_ownerKey", (range) => range.eq("ownerKey", ownerKey))
    .unique();
}

async function filmOf(ctx: QueryCtx, resumeId: Id<"resumes">) {
  return await ctx.db
    .query("verdicts")
    .withIndex("by_resumeId", (range) => range.eq("resumeId", resumeId))
    .first();
}

export const enabled = query({
  args: {},
  returns: v.boolean(),
  handler: async () => Boolean(env.HEDRA_API_KEY),
});

/** "off" also covers a page that already had its one film: there is nothing left to offer. */
export const available = action({
  args: { ownerKey: v.string() },
  returns: v.object({
    state: v.union(v.literal("off"), v.literal("empty"), v.literal("ready")),
  }),
  handler: async (ctx, { ownerKey }): Promise<{ state: "off" | "empty" | "ready" }> => {
    if (!env.HEDRA_API_KEY) return { state: "off" };
    const mayFilm: boolean = await ctx.runQuery(internal.verdicts.mayFilm, { ownerKey });
    if (!mayFilm) return { state: "off" };
    await enforceLimit(ctx, "checkFilm", ownerKey);
    const balance = await readBalance();
    if (balance === null) return { state: "off" };
    return { state: balance < FILM_BUDGET_DOLLARS ? "empty" : "ready" };
  },
});

export const mayFilm = internalQuery({
  args: { ownerKey: v.string() },
  returns: v.boolean(),
  handler: async (ctx, { ownerKey }) => {
    const resume = await resumeOf(ctx, ownerKey);
    return resume !== null && (await filmOf(ctx, resume._id)) === null;
  },
});

/** Starts the film. A row appears once the wallet is known to cover it, and not before. */
export const render = action({
  args: { ownerKey: v.string() },
  returns: v.null(),
  handler: async (ctx, { ownerKey }): Promise<null> => {
    if (!env.HEDRA_API_KEY) throw new ConvexError("Films are not available.");
    const script: string = await ctx.runQuery(internal.verdicts.scriptFor, { ownerKey });
    await enforceLimit(ctx, "checkFilm", ownerKey);
    const balance = await readBalance();
    if (balance === null) throw new ConvexError(NO_ANSWER);
    if (balance < FILM_BUDGET_DOLLARS) {
      throw new ConvexError("The Hedra wallet cannot pay for a film right now.");
    }

    const form = new FormData();
    form.append("file", new Blob([drawPortrait()], { type: "image/png" }), "presenter.png");
    const portrait = await callHedra<{ url: string }>("/files", { method: "POST", body: form });
    if (portrait === null) throw new ConvexError(NO_ANSWER);

    const verdictId: Id<"verdicts"> = await ctx.runMutation(internal.verdicts.claim, {
      ownerKey,
      script,
    });
    const jobId = await generate(SPEECH, { text: script, voice_id: VOICE_ID }, verdictId);
    await ctx.runMutation(internal.verdicts.follow, {
      verdictId,
      stage: "speaking",
      jobId,
      portraitUrl: portrait.url,
    });
    return null;
  },
});

/** What the film will say, or a sentence that tells the owner why there can be no film. */
export const scriptFor = internalQuery({
  args: { ownerKey: v.string() },
  returns: v.string(),
  handler: async (ctx, { ownerKey }): Promise<string> => {
    const resume = await resumeOf(ctx, ownerKey);
    const results = await ctx.runQuery(api.results.forOwner, { ownerKey });
    if (resume === null || results === null) throw new ConvexError(RESULTS_DELETED);
    if ((await filmOf(ctx, resume._id)) !== null) throw new ConvexError(ALREADY_FILMED);
    const script = verdictFor(results);
    if (script === null) {
      throw new ConvexError("The film needs answers from three real people.");
    }
    return script;
  },
});

export const get = query({
  args: { ownerKey: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      status: v.union(stageValidator, v.literal("ready"), v.literal("failed")),
      videoUrl: v.union(v.string(), v.null()),
      error: v.union(v.string(), v.null()),
    }),
  ),
  handler: async (ctx, { ownerKey }) => {
    const resume = await resumeOf(ctx, ownerKey);
    const film = resume === null ? null : await filmOf(ctx, resume._id);
    if (film === null) return null;
    return {
      status: film.status,
      videoUrl:
        film.videoStorageId === undefined ? null : await ctx.storage.getUrl(film.videoStorageId),
      error: film.error ?? null,
    };
  },
});

// Null when Hedra refuses or cannot be reached.
async function callHedra<Answer>(path: string, init: RequestInit = {}): Promise<Answer | null> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Key ${env.HEDRA_API_KEY}`);
  try {
    const response = await fetch(`${HEDRA}${path}`, { ...init, headers });
    if (response.ok) return (await response.json()) as Answer;
    console.error(`Hedra answered ${response.status} to ${path}`);
  } catch (error) {
    console.error(`Hedra did not answer ${path}`, error);
  }
  return null;
}

async function readBalance(): Promise<number | null> {
  const answer = await callHedra<{ balance: number }>("/balance");
  return answer?.balance ?? null;
}

// The only place that asks Hedra to generate. Sends nothing unless the estimate is within the
// step's budget and the wallet covers it.
async function generate(
  { model, mostDollars }: { model: string; mostDollars: number },
  input: Record<string, unknown>,
  verdictId: Id<"verdicts">,
): Promise<string | null> {
  const balance = await readBalance();
  if (balance === null || balance <= 0) return null;
  const body = JSON.stringify({ input });
  const headers = { "Content-Type": "application/json" };
  const estimate = await callHedra<{ cost: number }>(`/models/${model}/estimate`, {
    method: "POST",
    headers,
    body,
  });
  if (estimate === null || !(estimate.cost <= Math.min(balance, mostDollars))) return null;
  const job = await callHedra<{ job_id: string }>(`/models/${model}`, {
    method: "POST",
    headers: { ...headers, "Idempotency-Key": `${verdictId}-${model}` },
    body,
  });
  return job?.job_id ?? null;
}

/** Takes the page's one film and one of the day's few, or throws when either is gone. */
export const claim = internalMutation({
  args: { ownerKey: v.string(), script: v.string() },
  returns: v.id("verdicts"),
  handler: async (ctx, { ownerKey, script }) => {
    const resume = await resumeOf(ctx, ownerKey);
    if (resume === null) throw new ConvexError(RESULTS_DELETED);
    if ((await filmOf(ctx, resume._id)) !== null) throw new ConvexError(ALREADY_FILMED);
    await enforceLimit(ctx, "renderFilm", ownerKey);
    const verdictId = await ctx.db.insert("verdicts", {
      resumeId: resume._id,
      script,
      status: "speaking",
    });
    // Scheduled actions can be lost; this makes sure the owner is not left waiting.
    await ctx.scheduler.runAfter(GIVE_UP_AFTER_MS, internal.verdicts.fail, { verdictId });
    return verdictId;
  },
});

async function markFailed(ctx: MutationCtx, verdictId: Id<"verdicts">): Promise<void> {
  const film = await ctx.db.get("verdicts", verdictId);
  if (film === null || film.status === "ready" || film.status === "failed") return;
  await ctx.db.patch("verdicts", verdictId, { status: "failed", error: COULD_NOT_FILM });
}

export const fail = internalMutation({
  args: { verdictId: v.id("verdicts") },
  returns: v.null(),
  handler: async (ctx, { verdictId }) => {
    await markFailed(ctx, verdictId);
    return null;
  },
});

/** Records a submitted job and starts watching it. A null job means Hedra did not take it. */
export const follow = internalMutation({
  args: {
    verdictId: v.id("verdicts"),
    stage: stageValidator,
    jobId: v.union(v.string(), v.null()),
    portraitUrl: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, { verdictId, stage, jobId, portraitUrl }) => {
    const film = await ctx.db.get("verdicts", verdictId);
    if (film === null || film.status === "failed") return null;
    if (jobId === null) {
      await markFailed(ctx, verdictId);
      return null;
    }
    await ctx.db.patch("verdicts", verdictId, { status: stage, jobId });
    await ctx.scheduler.runAfter(POLLING[stage].everyMs, internal.verdicts.poll, {
      verdictId,
      stage,
      jobId,
      portraitUrl,
      attempt: 1,
    });
    return null;
  },
});

/** False once the page is deleted or the film has been given up, so that nothing more is bought. */
export const isWanted = internalQuery({
  args: { verdictId: v.id("verdicts") },
  returns: v.boolean(),
  handler: async (ctx, { verdictId }) => {
    const film = await ctx.db.get("verdicts", verdictId);
    return film !== null && film.status !== "failed" && film.status !== "ready";
  },
});

type Job = {
  status: "IN_QUEUE" | "IN_PROGRESS" | "COMPLETED" | "FAILED";
  outputs?: { asset_id: string | null; url: string | null }[];
};

export const poll = internalAction({
  args: {
    verdictId: v.id("verdicts"),
    stage: stageValidator,
    jobId: v.string(),
    portraitUrl: v.string(),
    attempt: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, args): Promise<null> => {
    const { verdictId, stage, jobId, portraitUrl, attempt } = args;
    const isWanted: boolean = await ctx.runQuery(internal.verdicts.isWanted, { verdictId });
    if (!isWanted) return null;
    const job = await callHedra<Job>(`/jobs/${jobId}`);
    if (job?.status !== "COMPLETED" && job?.status !== "FAILED") {
      if (attempt >= POLLING[stage].mostPolls) {
        await ctx.runMutation(internal.verdicts.fail, { verdictId });
      } else {
        await ctx.scheduler.runAfter(POLLING[stage].everyMs, internal.verdicts.poll, {
          ...args,
          attempt: attempt + 1,
        });
      }
      return null;
    }

    const output = job.status === "COMPLETED" ? job.outputs?.[0] : undefined;
    if (stage === "speaking" && output?.asset_id) {
      const filmJobId = await generate(
        FILM,
        {
          prompt: "A drawn presenter faces the camera and speaks calmly, with small head movements.",
          aspect_ratio: "1:1",
          resolution: "540p",
          start_image: { source: "url", url: portraitUrl },
          audio: { source: "asset", asset_id: output.asset_id },
        },
        verdictId,
      );
      await ctx.runMutation(internal.verdicts.follow, {
        verdictId,
        stage: "filming",
        jobId: filmJobId,
        portraitUrl,
      });
      return null;
    }
    if (stage === "filming" && output?.url) {
      // A signed link on another host: it must not receive our key.
      const video = await fetch(output.url);
      if (video.ok) {
        const videoStorageId = await ctx.storage.store(await video.blob());
        await ctx.runMutation(internal.verdicts.finish, { verdictId, videoStorageId });
        return null;
      }
    }
    await ctx.runMutation(internal.verdicts.fail, { verdictId });
    return null;
  },
});

export const finish = internalMutation({
  args: { verdictId: v.id("verdicts"), videoStorageId: v.id("_storage") },
  returns: v.null(),
  handler: async (ctx, { verdictId, videoStorageId }) => {
    // The page may have been deleted while Hedra was rendering.
    if ((await ctx.db.get("verdicts", verdictId)) === null) {
      await deleteFile(ctx, videoStorageId);
      return null;
    }
    await ctx.db.patch("verdicts", verdictId, {
      status: "ready",
      videoStorageId,
      error: undefined,
    });
    return null;
  },
});

type Colour = readonly [red: number, green: number, blue: number];

const PORTRAIT_SIZE = 512;
const WALL: Colour = [226, 222, 211];
const HAIR: Colour = [58, 44, 40];
const SKIN: Colour = [214, 160, 124];
const SHADE: Colour = [190, 134, 100];
const JACKET: Colour = [44, 74, 92];
const SHIRT: Colour = [246, 243, 236];
const LIPS: Colour = [158, 82, 76];

// Ellipses painted in order: centre x, centre y, half width, half height.
const PRESENTER: readonly (readonly [number, number, number, number, Colour])[] = [
  [256, 212, 128, 150, HAIR],
  [256, 540, 220, 150, JACKET],
  [256, 420, 62, 66, SHIRT],
  [256, 372, 44, 66, SHADE],
  [150, 236, 15, 26, SHADE],
  [362, 236, 15, 26, SHADE],
  [256, 232, 104, 134, SKIN],
  [220, 110, 86, 42, HAIR],
  [318, 118, 62, 44, HAIR],
  [212, 190, 24, 5, HAIR],
  [300, 190, 24, 5, HAIR],
  [212, 222, 20, 12, SHIRT],
  [300, 222, 20, 12, SHIRT],
  [212, 222, 10, 11, HAIR],
  [300, 222, 10, 11, HAIR],
  [215, 218, 3, 3, SHIRT],
  [303, 218, 3, 3, SHIRT],
  [256, 268, 13, 8, SHADE],
  [256, 312, 34, 10, LIPS],
];

/** The presenter as a PNG. Drawn here so that nobody's face is ever sent to Hedra. */
export function drawPortrait(): Uint8Array<ArrayBuffer> {
  const rowLength = 1 + PORTRAIT_SIZE * 3; // each row starts with its filter byte, 0 for none
  const pixels = new Uint8Array(rowLength * PORTRAIT_SIZE);
  for (let y = 0; y < PORTRAIT_SIZE; y++) {
    for (let x = 0; x < PORTRAIT_SIZE; x++) {
      let [red, green, blue] = WALL;
      for (const [centreX, centreY, halfWidth, halfHeight, colour] of PRESENTER) {
        const distance = Math.hypot((x - centreX) / halfWidth, (y - centreY) / halfHeight) - 1;
        // Part cover at the rim gives a smooth edge.
        const cover = Math.min(1, Math.max(0, 0.5 - distance * Math.min(halfWidth, halfHeight)));
        red += (colour[0] - red) * cover;
        green += (colour[1] - green) * cover;
        blue += (colour[2] - blue) * cover;
      }
      pixels.set([red, green, blue], y * rowLength + 1 + x * 3);
    }
  }

  const header = new Uint8Array(13);
  const headerView = new DataView(header.buffer);
  headerView.setUint32(0, PORTRAIT_SIZE);
  headerView.setUint32(4, PORTRAIT_SIZE);
  header.set([8, 2], 8); // eight bits a channel, red green blue
  return joined([
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", header),
    pngChunk("IDAT", storedZlib(pixels)),
    pngChunk("IEND", new Uint8Array(0)),
  ]);
}

function joined(parts: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const whole = new Uint8Array(parts.reduce((length, part) => length + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    whole.set(part, offset);
    offset += part.length;
  }
  return whole;
}

function pngChunk(name: string, data: Uint8Array): Uint8Array {
  const chunk = joined([new Uint8Array(4), new TextEncoder().encode(name), data, new Uint8Array(4)]);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length);
  let checksum = 0xffffffff;
  for (const byte of chunk.subarray(4, chunk.length - 4)) {
    checksum ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      checksum = checksum & 1 ? (checksum >>> 1) ^ 0xedb88320 : checksum >>> 1;
    }
  }
  view.setUint32(chunk.length - 4, ~checksum >>> 0);
  return chunk;
}

// A zlib stream without compression: the Convex runtime has no compressor.
function storedZlib(data: Uint8Array): Uint8Array {
  const parts: Uint8Array[] = [new Uint8Array([0x78, 0x01])];
  const longest = 0xffff;
  for (let start = 0; start < data.length; start += longest) {
    const block = data.subarray(start, start + longest);
    const isLast = start + longest >= data.length ? 1 : 0;
    const size = block.length;
    parts.push(new Uint8Array([isLast, size & 255, size >> 8, ~size & 255, (~size >> 8) & 255]), block);
  }
  let low = 1;
  let high = 0;
  for (const byte of data) {
    low = (low + byte) % 65521;
    high = (high + low) % 65521;
  }
  parts.push(new Uint8Array([high >> 8, high & 255, low >> 8, low & 255]));
  return joined(parts);
}
