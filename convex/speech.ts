// A reviewer says what they remember instead of typing it. AssemblyAI turns the audio into words;
// then the audio leaves our storage and the transcript leaves theirs.

import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { env, internalAction, internalMutation, query } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import { enforceLimit } from "./limits.ts";
import { ANSWER_WINDOW_MS, deleteFile } from "./looks.ts";

const TRANSCRIPTS = "https://api.assemblyai.com/v2/transcript";

const TYPE_INSTEAD = "We could not hear that. Type what you remember instead.";
export const NOTE_TOO_LONG = "That recording is too long. Type what you remember instead.";

export const MOST_NOTE_BYTES = 1_000_000;
const LONGEST_NOTE_SECONDS = 21; // twenty, plus the second the recorder takes to stop
const LONGEST_TRANSCRIPT = 1_000;
const POLL_EVERY_MS = 1_500;
const MOST_POLLS = 40;
const GIVE_UP_AFTER_MS = 2 * 60 * 1000;
const FORGET_AGAIN_AFTER_MS = 60 * 1000;
const MOST_FORGET_ATTEMPTS = 5;

type Transcript = {
  id: string;
  status: "queued" | "processing" | "completed" | "error";
  text: string | null;
  audio_duration: number | null; // seconds
};

// The look this ticket may still add a spoken note to.
async function lookAwaitingNote(ctx: MutationCtx, ticket: string): Promise<Doc<"looks">> {
  if (!env.ASSEMBLYAI_API_KEY) throw new ConvexError("Type what you remember instead.");
  const look = await ctx.db
    .query("looks")
    .withIndex("by_ticket", (range) => range.eq("ticket", ticket))
    .unique();
  if (look?.state !== "closed" || look.remembered !== undefined) {
    throw new ConvexError("You can record only after the look, before the first answer is in.");
  }
  if (Date.now() > (look.closesAt ?? 0) + ANSWER_WINDOW_MS) {
    throw new ConvexError("This look is over.");
  }
  const note = await ctx.db
    .query("voiceNotes")
    .withIndex("by_lookId", (range) => range.eq("lookId", look._id))
    .first();
  if (note !== null) {
    throw new ConvexError("You have already recorded once. Type anything you want to add.");
  }
  return look;
}

export const enabled = query({
  args: {},
  returns: v.boolean(),
  handler: async () => Boolean(env.ASSEMBLYAI_API_KEY),
});

export function checkAudioType(type: string): void {
  if (!type.startsWith("audio/")) throw new ConvexError(TYPE_INSTEAD);
}

/** Called by the upload route before it stores a recording. */
export const admit = internalMutation({
  args: { ticket: v.string() },
  returns: v.null(),
  handler: async (ctx, { ticket }) => {
    const look = await lookAwaitingNote(ctx, ticket);
    await enforceLimit(ctx, "recordVoice", look.reviewerKey);
    return null;
  },
});

/** Called by the upload route once the recording is stored. */
export const transcribe = internalMutation({
  args: { ticket: v.string(), storageId: v.id("_storage") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const look = await lookAwaitingNote(ctx, args.ticket);
    const noteId = await ctx.db.insert("voiceNotes", {
      lookId: look._id,
      storageId: args.storageId,
      status: "transcribing",
    });
    await ctx.scheduler.runAfter(0, internal.speech.submit, { noteId, storageId: args.storageId });
    // Scheduled actions can be lost; this makes sure the audio goes and the visitor hears back.
    await ctx.scheduler.runAfter(GIVE_UP_AFTER_MS, internal.speech.finish, {
      noteId,
      error: TYPE_INSTEAD,
    });
    return null;
  },
});

export const get = query({
  args: { ticket: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      status: v.union(v.literal("transcribing"), v.literal("ready"), v.literal("failed")),
      transcript: v.union(v.string(), v.null()),
      error: v.union(v.string(), v.null()),
    }),
  ),
  handler: async (ctx, args) => {
    const look = await ctx.db
      .query("looks")
      .withIndex("by_ticket", (range) => range.eq("ticket", args.ticket))
      .unique();
    if (look === null) return null;
    const note = await ctx.db
      .query("voiceNotes")
      .withIndex("by_lookId", (range) => range.eq("lookId", look._id))
      .first();
    if (note === null) return null;
    return {
      status: note.status,
      transcript: note.transcript ?? null,
      error: note.error ?? null,
    };
  },
});

// Null when the request never got an answer.
async function askAssemblyAi(path: string, init: RequestInit): Promise<Response | null> {
  try {
    return await fetch(`${TRANSCRIPTS}${path}`, {
      ...init,
      headers: {
        Authorization: env.ASSEMBLYAI_API_KEY ?? "",
        "Content-Type": "application/json",
      },
    });
  } catch {
    return null;
  }
}

export const submit = internalAction({
  args: { noteId: v.id("voiceNotes"), storageId: v.id("_storage") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const audioUrl = await ctx.storage.getUrl(args.storageId);
    if (audioUrl === null) return null;
    const response = await askAssemblyAi("", {
      method: "POST",
      body: JSON.stringify({
        audio_url: audioUrl,
        // Hours of silence fit in a small file. Only what is transcribed is billed.
        audio_end_at: LONGEST_NOTE_SECONDS * 1000,
        speech_models: ["universal-2"],
        // Language detection wants at least 15 seconds of speech. Never send the page's terms as
        // key terms: the model would then hear words the reviewer did not say.
        language_code: "en",
      }),
    });
    if (!response?.ok) {
      console.error(`AssemblyAI answered ${response?.status ?? "nothing"}`);
      await ctx.runMutation(internal.speech.finish, { noteId: args.noteId, error: TYPE_INSTEAD });
      return null;
    }
    const { id } = (await response.json()) as Transcript;
    // Scheduled before the polling, so that the transcript goes even if a poll is lost.
    await ctx.scheduler.runAfter(GIVE_UP_AFTER_MS, internal.speech.forget, {
      transcriptId: id,
      attempt: 1,
    });
    await ctx.scheduler.runAfter(POLL_EVERY_MS, internal.speech.poll, {
      noteId: args.noteId,
      transcriptId: id,
      attempt: 1,
    });
    return null;
  },
});

export const poll = internalAction({
  args: { noteId: v.id("voiceNotes"), transcriptId: v.string(), attempt: v.number() },
  returns: v.null(),
  handler: async (ctx, { noteId, transcriptId, attempt }) => {
    const response = await askAssemblyAi(`/${transcriptId}`, { method: "GET" });
    const transcript = response?.ok ? ((await response.json()) as Transcript) : null;
    const settled = transcript?.status === "completed" || transcript?.status === "error";
    if (!settled && attempt < MOST_POLLS) {
      await ctx.scheduler.runAfter(POLL_EVERY_MS, internal.speech.poll, {
        noteId,
        transcriptId,
        attempt: attempt + 1,
      });
      return null;
    }

    const words = transcript?.status === "completed" ? (transcript.text ?? "").trim() : "";
    const isTooLong = (transcript?.audio_duration ?? 0) > LONGEST_NOTE_SECONDS;
    await ctx.runMutation(
      internal.speech.finish,
      isTooLong || words === ""
        ? { noteId, error: isTooLong ? NOTE_TOO_LONG : TYPE_INSTEAD }
        : { noteId, transcript: words.slice(0, LONGEST_TRANSCRIPT) },
    );
    return null;
  },
});

export const finish = internalMutation({
  args: {
    noteId: v.id("voiceNotes"),
    transcript: v.optional(v.string()),
    error: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, { noteId, transcript, error }) => {
    const note = await ctx.db.get("voiceNotes", noteId);
    if (note === null || note.status !== "transcribing") return null;
    if (note.storageId !== undefined) await deleteFile(ctx, note.storageId);
    await ctx.db.patch("voiceNotes", noteId, {
      status: transcript === undefined ? "failed" : "ready",
      storageId: undefined,
      transcript,
      error,
    });
    return null;
  },
});

/** Deletes the transcript at AssemblyAI, trying again later if that fails. */
export const forget = internalAction({
  args: { transcriptId: v.string(), attempt: v.number() },
  returns: v.null(),
  handler: async (ctx, { transcriptId, attempt }) => {
    const response = await askAssemblyAi(`/${transcriptId}`, { method: "DELETE" });
    if (response?.ok || response?.status === 404) return null;
    if (attempt >= MOST_FORGET_ATTEMPTS) {
      console.error(`AssemblyAI kept transcript ${transcriptId}: ${response?.status ?? "no answer"}`);
      return null;
    }
    await ctx.scheduler.runAfter(FORGET_AGAIN_AFTER_MS, internal.speech.forget, {
      transcriptId,
      attempt: attempt + 1,
    });
    return null;
  },
});
