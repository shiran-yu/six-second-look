import { DAY, HOUR, MINUTE, RateLimiter } from "@convex-dev/rate-limiter";
import { ConvexError, v } from "convex/values";
import { components } from "./_generated/api";
import { internalMutation } from "./_generated/server";
import type { ActionCtx, MutationCtx } from "./_generated/server";

// Personal limits count by network address, which a whole office or judging room can share, so
// they are generous. Every action also has one limit shared by everybody.
const rateLimiter = new RateLimiter(components.rateLimiter, {
  uploadPagePerCaller: { kind: "token bucket", rate: 30, period: HOUR },
  uploadPageOverall: { kind: "token bucket", rate: 200, period: HOUR },

  createPagePerCaller: { kind: "token bucket", rate: 30, period: HOUR },
  createPageOverall: { kind: "token bucket", rate: 100, period: HOUR },

  beginLookPerCaller: { kind: "token bucket", rate: 360, period: HOUR, capacity: 120 },
  beginLookOverall: { kind: "token bucket", rate: 1500, period: HOUR },

  // One Firecrawl credit each. postings.ts stops at 30 a day, so one address gets half of that.
  readPostingPerCaller: { kind: "token bucket", rate: 15, period: DAY },
  readPostingOverall: { kind: "token bucket", rate: 100, period: DAY, capacity: 40 },

  pastePostingPerCaller: { kind: "token bucket", rate: 60, period: HOUR },
  pastePostingOverall: { kind: "token bucket", rate: 400, period: HOUR },

  openRoomPerCaller: { kind: "token bucket", rate: 20, period: HOUR },
  openRoomOverall: { kind: "token bucket", rate: 200, period: HOUR },

  joinRoomPerCaller: { kind: "token bucket", rate: 360, period: HOUR, capacity: 120 },
  joinRoomOverall: { kind: "token bucket", rate: 1500, period: HOUR },

  recordVoicePerCaller: { kind: "token bucket", rate: 20, period: HOUR },
  // A free AssemblyAI account may open five sessions a minute.
  recordVoiceOverall: { kind: "token bucket", rate: 3, period: MINUTE, capacity: 2 },
  // Its free credit is spent by open time, so one day has an end too.
  recordVoiceToday: { kind: "fixed window", rate: 150, period: DAY, start: MINUTE },

  checkFilmPerCaller: { kind: "token bucket", rate: 60, period: HOUR },
  checkFilmOverall: { kind: "token bucket", rate: 200, period: HOUR },

  // Films cost real money. Days start at 00:01 UTC, when forgetCallers clears the counters.
  renderFilmPerCaller: { kind: "fixed window", rate: 2, period: DAY, start: MINUTE },
  renderFilmOverall: { kind: "fixed window", rate: 3, period: DAY, start: MINUTE },
});

export type LimitedAction =
  | "uploadPage"
  | "createPage"
  | "beginLook"
  | "readPosting"
  | "pastePosting"
  | "openRoom"
  | "joinRoom"
  | "recordVoice"
  | "checkFilm"
  | "renderFilm";

const TOO_MANY_VOICES = "Many people are speaking right now. Type what you remember instead.";
const LONGEST_KEY = 64; // real keys have 32 characters

/**
 * Counts one use of an action, or throws a sentence the visitor can read. Call it before a key from
 * the browser is stored: it also refuses keys that are too long.
 */
export async function enforceLimit(
  ctx: MutationCtx | ActionCtx,
  action: LimitedAction,
  key: string,
): Promise<void> {
  if (key.length > LONGEST_KEY) throw new ConvexError("Reload the page and try again.");
  // Browsers choose their own keys, so the address counts. A mutation called by an HTTP action
  // sees the address of the HTTP request.
  const { ip } = await ctx.meta.getRequestMetadata();
  const caller = ip === null ? key : networkOf(ip);
  const own = await rateLimiter.limit(ctx, `${action}PerCaller`, { key: caller });
  if (!own.ok) {
    throw new ConvexError(
      `That is a lot of tries in a short time. Try again in ${waitInWords(own.retryAfter)}.`,
    );
  }
  const shared = await rateLimiter.limit(ctx, `${action}Overall`);
  if (!shared.ok) {
    if (action === "recordVoice") throw new ConvexError(TOO_MANY_VOICES);
    throw new ConvexError(
      `Many people are using this right now. Try again in ${waitInWords(shared.retryAfter)}.`,
    );
  }
  if (action === "recordVoice" && !(await rateLimiter.limit(ctx, "recordVoiceToday")).ok) {
    throw new ConvexError(TOO_MANY_VOICES);
  }
}

/** For a token that never came, so an outage does not use up the day. */
export async function giveBackVoice(ctx: MutationCtx): Promise<void> {
  await rateLimiter.credit(ctx, "recordVoiceToday", { count: 1 });
}

// One home gets a whole IPv6 network, so only its first four groups count. IPv4 stays as it is.
function networkOf(ip: string): string {
  if (!ip.includes(":") || ip.includes(".")) return ip;
  const [head = "", tail] = ip.split("::");
  const groups = head.split(":");
  // "::" stands for as many zero groups as make eight in all.
  if (tail !== undefined) {
    const last = tail.split(":");
    while (groups.length + last.length < 8) groups.push("0");
    groups.push(...last);
  }
  return groups.slice(0, 4).join(":");
}

/** Deletes every counter, and the addresses in them. Runs at 00:01 UTC. */
export const forgetCallers = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx): Promise<null> => {
    await ctx.runMutation(components.rateLimiter.lib.clearAll, {});
    return null;
  },
});

function waitInWords(milliseconds: number): string {
  const minutes = Math.ceil(milliseconds / MINUTE);
  if (minutes <= 1) return "a minute";
  if (minutes < 60) return `${minutes} minutes`;
  const hours = Math.ceil(minutes / 60);
  return hours === 1 ? "an hour" : `${hours} hours`;
}
