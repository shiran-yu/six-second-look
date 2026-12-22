import { DAY, HOUR, MINUTE, RateLimiter } from "@convex-dev/rate-limiter";
import { ConvexError } from "convex/values";
import { components } from "./_generated/api";
import type { ActionCtx, MutationCtx } from "./_generated/server";

// Browsers choose their own keys, so every action also has one limit shared by everybody.
const rateLimiter = new RateLimiter(components.rateLimiter, {
  uploadPagePerKey: { kind: "token bucket", rate: 10, period: HOUR },
  uploadPageOverall: { kind: "token bucket", rate: 100, period: HOUR },

  createPagePerKey: { kind: "token bucket", rate: 10, period: HOUR },
  createPageOverall: { kind: "token bucket", rate: 100, period: HOUR },

  beginLookPerKey: { kind: "token bucket", rate: 20, period: 10 * MINUTE },
  beginLookOverall: { kind: "token bucket", rate: 1500, period: HOUR },

  // One Firecrawl credit each, 1,000 a month.
  readPostingPerKey: { kind: "token bucket", rate: 5, period: HOUR },
  readPostingOverall: { kind: "token bucket", rate: 100, period: DAY, capacity: 40 },

  pastePostingPerKey: { kind: "token bucket", rate: 20, period: HOUR },
  pastePostingOverall: { kind: "token bucket", rate: 400, period: HOUR },

  uploadVoicePerKey: { kind: "token bucket", rate: 10, period: HOUR },
  uploadVoiceOverall: { kind: "token bucket", rate: 100, period: HOUR },

  transcribeVoicePerKey: { kind: "token bucket", rate: 10, period: HOUR },
  transcribeVoiceOverall: { kind: "token bucket", rate: 100, period: HOUR },

  checkFilmPerKey: { kind: "token bucket", rate: 20, period: HOUR },
  checkFilmOverall: { kind: "token bucket", rate: 200, period: HOUR },

  renderFilmPerKey: { kind: "fixed window", rate: 2, period: DAY },
  renderFilmOverall: { kind: "fixed window", rate: 20, period: DAY },
});

export type LimitedAction =
  | "uploadPage"
  | "createPage"
  | "beginLook"
  | "readPosting"
  | "pastePosting"
  | "uploadVoice"
  | "transcribeVoice"
  | "checkFilm"
  | "renderFilm";

/** Counts one use of an action, or throws a sentence the visitor can read. */
export async function enforceLimit(
  ctx: MutationCtx | ActionCtx,
  action: LimitedAction,
  key: string,
): Promise<void> {
  const own = await rateLimiter.limit(ctx, `${action}PerKey`, { key });
  if (!own.ok) {
    throw new ConvexError(
      `That is a lot of tries in a short time. Try again in ${waitInWords(own.retryAfter)}.`,
    );
  }
  const shared = await rateLimiter.limit(ctx, `${action}Overall`);
  if (!shared.ok) {
    throw new ConvexError(
      `Many people are using this right now. Try again in ${waitInWords(shared.retryAfter)}.`,
    );
  }
}

function waitInWords(milliseconds: number): string {
  const minutes = Math.ceil(milliseconds / MINUTE);
  if (minutes <= 1) return "a minute";
  if (minutes < 60) return `${minutes} minutes`;
  const hours = Math.ceil(minutes / 60);
  return hours === 1 ? "an hour" : `${hours} hours`;
}
