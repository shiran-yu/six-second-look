// What the server did for one look, in sentences. No React, and nothing about the page or its terms.

import type { FunctionReturnType } from "convex/server";
import type { api } from "../../convex/_generated/api";

export type LookState = NonNullable<FunctionReturnType<typeof api.looks.state>>;

/** What has happened, oldest first. */
export function doneSteps(look: LookState | null): string[] {
  if (look === null || look.state === "ready") return [];
  const steps = ["The server handed the page out, once."];
  if (look.state === "open") return steps;
  steps.push("The server closed the look on its own clock.");
  // The server drops the first answer when the whole answer is in.
  if (look.state === "answered" || look.remembered !== null) {
    steps.push("The first answer is locked. Only then does the server send the terms.");
  }
  if (look.state === "answered") steps.push("The answer is in.");
  return steps;
}

/** What comes next, or null when the look is finished. */
export function nextStep(look: LookState | null): string | null {
  if (look === null || look.state === "ready") return "Waiting for the reader to ask for the page.";
  if (look.state === "open") return "The server closes this look by itself.";
  if (look.state === "answered") return null;
  return look.remembered === null ? "Waiting for the first answer." : "Waiting for the other answers.";
}

const LONGEST_LOOK_S = 8; // the server closes a look after 7.5 seconds

/** Whole seconds until the server closes the look, or null when this device's clock is off. */
export function secondsLeft(closesAt: number, now: number): number | null {
  const seconds = Math.ceil((closesAt - now) / 1000);
  return seconds >= 1 && seconds <= LONGEST_LOOK_S ? seconds : null;
}
