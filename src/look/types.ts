import type { FunctionReturnType } from "convex/server";
import type { api } from "../../convex/_generated/api";

export type QuestionSet = NonNullable<FunctionReturnType<typeof api.looks.questions>>;
export type Reveal = NonNullable<FunctionReturnType<typeof api.looks.reveal>>;
export type RevealTerm = Reveal["terms"][number];

/** Tapped, named from memory, or both. */
export function cameUp(term: RevealTerm): boolean {
  return term.tapped || term.recalled;
}

/** A tested term that did not come up, not even in part, and was never on this person's screen. */
export function isNotReached(term: RevealTerm): boolean {
  return term.kind === "target" && !cameUp(term) && !term.partly && !term.reached;
}
