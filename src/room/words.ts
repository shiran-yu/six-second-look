// What the big screen says. No React, no Convex.

export type Stage = "waiting" | "looking" | "writing" | "locked" | "done";

export const people = (count: number) => (count === 1 ? "1 person" : `${count} people`);

/** The people whose first answer is in. What they named is counted, so every total is of these. */
export function answeredFirst(stages: readonly Stage[]): number {
  return stages.filter((stage) => stage === "locked" || stage === "done").length;
}

/** Whether nobody can be prompted by the words any more. Someone who never began does not hold it up. */
export function isEveryoneDone(stages: readonly Stage[]): boolean {
  const began = stages.filter((stage) => stage !== "waiting");
  return began.length > 0 && began.every((stage) => stage === "done");
}

/** One line for the room on what is going on, by the ones who are furthest behind. */
export function roomHeadline(stages: readonly Stage[]): string {
  const has = (stage: Stage) => stages.includes(stage);
  if (has("looking")) return "Six seconds. Look at your own screen.";
  if (has("writing")) return "The page is gone. What do you remember?";
  if (has("locked")) return "A few more questions.";
  if (has("done")) return "This is what stuck.";
  return "Here it comes.";
}

export function roomCounts(stages: readonly Stage[]): string {
  const count = (...wanted: Stage[]) => stages.filter((stage) => wanted.includes(stage)).length;
  const parts = [
    [count("waiting"), "waiting"],
    [count("looking"), "looking"],
    [count("writing"), "remembering"],
    [count("locked"), "at the other questions"],
    [count("done"), "done"],
  ] as const;
  return parts
    .filter(([number]) => number > 0)
    .map(([number, what]) => `${number} ${what}`)
    .join(", ");
}
