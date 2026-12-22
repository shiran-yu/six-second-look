// A reviewer says what they remember instead of typing it. AssemblyAI turns the audio into words;
// then the audio leaves our storage and the transcript leaves theirs.

import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { env, internalAction, internalMutation, mutation, query } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import { enforceLimit } from "./limits.ts";
import { deleteFile } from "./looks.ts";

const TRANSCRIPTS = "https://api.assemblyai.com/v2/transcript";

const TYPE_INSTEAD = "We could not hear that. Type what you remember instead.";
const TOO_LONG = "That recording is too long. Type what you remember instead.";

const LARGEST_NOTE_BYTES = 1_000_000;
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
  if (look === null || look.state !== "closed") {
    throw new ConvexError("You can record only after the look, before you answer.");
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

export const uploadUrl = mutation({
  args: { ticket: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const look = await lookAwaitingNote(ctx, args.ticket);
    await enforceLimit(ctx, "uploadVoice", look.reviewerKey);
    return await ctx.storage.generateUploadUrl();
  },
});

export const transcribe = mutation({
  args: { ticket: v.string(), storageId: v.id("_storage") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const look = await lookAwaitingNote(ctx, args.ticket);
    await enforceLimit(ctx, "transcribeVoice", look.reviewerKey);
    const file = await ctx.db.system.get("_storage", args.storageId);
    // Finished notes are deleted, so a file that is not audio must never become one.
    if (file === null || !file.contentType?.startsWith("audio/")) {
      throw new ConvexError(TYPE_INSTEAD);
    }
    if (file.size > LARGEST_NOTE_BYTES) {
      // Throwing here would undo the deletion, so the refusal is recorded on the note.
      await ctx.storage.delete(args.storageId);
      await ctx.db.insert("voiceNotes", { lookId: look._id, status: "failed", error: TOO_LONG });
      return null;
    }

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
        ? { noteId, error: isTooLong ? TOO_LONG : TYPE_INSTEAD }
        : { noteId, transcript: words.slice(0, LONGEST_TRANSCRIPT) },
    );
    await ctx.scheduler.runAfter(0, internal.speech.forget, { transcriptId, attempt: 1 });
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
