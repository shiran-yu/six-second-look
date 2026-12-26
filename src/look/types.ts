import type { FunctionReturnType } from "convex/server";
import type { api } from "../../convex/_generated/api";

export type QuestionSet = NonNullable<FunctionReturnType<typeof api.looks.questions>>;
export type Reveal = NonNullable<FunctionReturnType<typeof api.looks.reveal>>;
export type RevealTerm = Reveal["terms"][number];

/** Tapped, named from memory, or both. */
export function cameUp(term: RevealTerm): boolean {
  return term.tapped || term.recalled;
}

/** Picked from the list without naming it from memory first. */
export function wasPickedOnly(term: RevealTerm): boolean {
  return term.tapped && !term.recalled;
}

/** Visual tier for a term that came up on the reveal sheet or tally. */
export function revealTone(term: RevealTerm): "remembered" | "picked" | "untested" {
  if (term.kind === "extra") return "untested";
  return term.recalled ? "remembered" : "picked";
}

/** A tested term that did not come up, not even in part, and was never on this person's screen. */
export function isNotReached(term: RevealTerm): boolean {
  return term.kind === "target" && !cameUp(term) && !term.partly && !term.reached;
}
