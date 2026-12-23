// What the server did for one look, in a few words. No React, and nothing about the page or its terms.

import type { FunctionReturnType } from "convex/server";
import type { api } from "../../convex/_generated/api";

export type LookState = NonNullable<FunctionReturnType<typeof api.looks.state>>;

export const STEPS = ["Page handed out, once", "Look closed by the server", "First answer locked", "Answer in"] as const;

/** What has happened, oldest first: the first few of STEPS. */
export function doneSteps(look: LookState | null): readonly string[] {
  if (look === null || look.state === "ready") return [];
  if (look.state === "open") return STEPS.slice(0, 1);
  if (look.state === "answered") return STEPS;
  // The server drops the first answer when the whole answer is in.
  return STEPS.slice(0, look.remembered === null ? 2 : 3);
}

/** Why nothing more will come, or null while something can. */
export function endOfLook(look: LookState | null | undefined, hasTicket: boolean, now: number): string | null {
  if (hasTicket && look === null) return "This look was replaced by a newer one.";
  if (look?.state !== "closed" || look.closesAt === null || now <= look.closesAt + ANSWER_WINDOW_MS) return null;
  return "Nobody answered in 15 minutes, so the server takes no answer now.";
}

export const ANSWER_WINDOW_MS = 15 * 60_000; // as on the server
const LONGEST_LOOK_S = 8; // the server closes a look after 7.5 seconds

/** Whole seconds until the server closes the look, or null when this device's clock is off. */
export function secondsLeft(closesAt: number, now: number): number | null {
  const seconds = Math.ceil((closesAt - now) / 1000);
  return seconds >= 1 && seconds <= LONGEST_LOOK_S ? seconds : null;
}
