// A reviewer says what they remember instead of typing it. The browser sends the sound straight to
// AssemblyAI's EU servers and gets the words back while the person speaks. Only a short-lived token
// comes from here, so our key stays on the server and the recording never reaches us.

import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import { action, env, internalMutation, query } from "./_generated/server";
import { enforceLimit, giveBackVoice } from "./limits.ts";
import { ANSWER_WINDOW_MS } from "./looks.ts";

// AssemblyAI does not train its models on what its EU servers receive.
const TOKENS = "https://token.eu.assemblyai.com/v1/token";
const TYPE_INSTEAD = "We cannot listen right now. Type what you remember instead.";
const SECONDS_TO_CONNECT = 15; // a token opens any number of sessions until then
const LONGEST_SESSION_SECONDS = 60; // the least AssemblyAI accepts; the browser stops after twenty

export const enabled = query({
  args: {},
  returns: v.boolean(),
  handler: async () => Boolean(env.ASSEMBLYAI_API_KEY),
});

/** A token for one spoken answer. The browser asks once the person has agreed to the notice. */
export const start = action({
  args: { ticket: v.string(), agreed: v.boolean() },
  returns: v.object({ token: v.string() }),
  handler: async (ctx, { ticket, agreed }): Promise<{ token: string }> => {
    if (!agreed) throw new ConvexError("Agree to send your voice to AssemblyAI, or type instead.");
    await ctx.runMutation(internal.assemblyai.admit, { ticket });
    const res = await fetch(TOKENS, {
      method: "POST",
      headers: {
        Authorization: env.ASSEMBLYAI_API_KEY ?? "",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        product: "streaming",
        expires_in_seconds: SECONDS_TO_CONNECT,
        max_session_duration_seconds: LONGEST_SESSION_SECONDS,
      }),
    }).catch(() => null);
    try {
      const { token } = (res?.ok ? await res.json() : {}) as { token?: string };
      if (typeof token === "string" && token.length > 0) return { token };
    } catch {}
    console.error(`AssemblyAI answered ${res?.status ?? "nothing"}`);
    await ctx.runMutation(internal.assemblyai.giveBack, { ticket });
    throw new ConvexError(TYPE_INSTEAD);
  },
});

/** Lets each look speak once: after it has closed, and before its first answer is in. */
export const admit = internalMutation({
  args: { ticket: v.string() },
  returns: v.null(),
  handler: async (ctx, { ticket }) => {
    if (!env.ASSEMBLYAI_API_KEY) throw new ConvexError(TYPE_INSTEAD);
    const look = await ctx.db
      .query("looks")
      .withIndex("by_ticket", (range) => range.eq("ticket", ticket))
      .unique();
    if (look?.state !== "closed" || look.remembered !== undefined) {
      throw new ConvexError("You can speak only after the look, before the first answer is in.");
    }
    if (Date.now() > (look.closesAt ?? 0) + ANSWER_WINDOW_MS) {
      throw new ConvexError("This look is over.");
    }
    if (look.spoken === true) {
      throw new ConvexError("You have already spoken once. Type anything you want to add.");
    }
    await enforceLimit(ctx, "recordVoice", look.reviewerKey);
    await ctx.db.patch("looks", look._id, { spoken: true });
    return null;
  },
});

/** No token came, so the look may ask again. */
export const giveBack = internalMutation({
  args: { ticket: v.string() },
  returns: v.null(),
  handler: async (ctx, { ticket }) => {
    const look = await ctx.db
      .query("looks")
      .withIndex("by_ticket", (range) => range.eq("ticket", ticket))
      .unique();
    if (look !== null) await ctx.db.patch("looks", look._id, { spoken: undefined });
    await giveBackVoice(ctx, look?.reviewerKey);
    return null;
  },
});
