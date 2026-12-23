// What the big screen says. No React, no Convex.

export type Stage = "waiting" | "looking" | "writing" | "locked" | "away" | "done";

export const people = (count: number) => (count === 1 ? "1 person" : `${count} people`);

/** The people whose first answer is in. What they named is counted, so every total is of these. */
export function answeredFirst(stages: readonly Stage[]): number {
  return stages.filter((stage) => stage === "locked" || stage === "done").length;
}

/**
 * Whether the words may be shown: somebody has answered, and nobody who began is still at it.
 * Someone who never began, or has gone away, does not hold it up.
 */
export function isEveryoneDone(stages: readonly Stage[]): boolean {
  const present = stages.filter((stage) => stage !== "waiting" && stage !== "away");
  return present.length > 0 && present.every((stage) => stage === "done");
}

/** One line for the room on what is going on, by the ones who are furthest behind. */
export function roomHeadline(stages: readonly Stage[]): string {
  const has = (stage: Stage) => stages.includes(stage);
  if (has("looking")) return "Six seconds. Look at your own screen.";
  if (has("writing")) return "The page is gone. What do you remember?";
  if (has("locked")) return "A few more questions.";
  if (has("done")) return "This is what stuck.";
  if (has("away")) return "Nobody has answered yet.";
  return "Here it comes.";
}

export function roomCounts(stages: readonly Stage[]): string {
  const count = (...wanted: Stage[]) => stages.filter((stage) => wanted.includes(stage)).length;
  const parts = [
    [count("waiting"), "waiting"],
    [count("looking"), "looking"],
    [count("writing"), "remembering"],
    [count("locked"), "at the other questions"],
    [count("away"), "away"],
    [count("done"), "done"],
  ] as const;
  return parts
    .filter(([number]) => number > 0)
    .map(([number, what]) => `${number} ${what}`)
    .join(", ");
}
