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
export function roomHeadline(stages: readonly Stage[], isPracticeAlone = false): string {
  const has = (stage: Stage) => stages.includes(stage);
  if (isPracticeAlone && has("looking")) return "Six seconds. The practice readers have the page.";
  if (isPracticeAlone && has("writing")) return "The page is gone. What will they remember?";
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

const practiceReaders = (count: number) =>
  `${count === 1 ? "1 practice reader" : `${count} practice readers`}, made up`;

/** Beside every count that has practice readers in it, so that nobody takes them for people. */
export function practiceNote(real: number, practice: number): string {
  if (practice === 0) return "";
  return `${real === 0 ? "" : "Among them "}${practiceReaders(practice)}.`;
}

/** Who waits for the start. */
export function whoIsIn(real: number, practice: number): string {
  if (real + practice === 0) return "Nobody is in yet.";
  const parts = [real > 0 && `${people(real)} in the room.`, practice > 0 && `${practiceReaders(practice)}.`];
  return parts.filter(Boolean).join(" ");
}

/** The first and the last line of the saved picture, by who has answered. */
export function pictureWords(real: number, practice: number, kind: "demo" | "user"): { heading: string; foot: string } {
  if (practice === 0) {
    return {
      heading: `${people(real)} saw a resume for six seconds. This is what stuck.`,
      foot: kind === "demo" ? "From memory. The resume is made up." : "Named from memory.",
    };
  }
  return {
    heading:
      real === 0
        ? `${practiceReaders(practice)}. This is how a room fills in.`
        : `What stuck with ${people(real)} and ${practiceReaders(practice)}.`,
    foot: "The resume is made up too.",
  };
}

/** Why the page is still empty after an answer. That a term without a place was named stays untold. */
export function nothingMarked(answered: number, isTermNamed: boolean): string {
  const [answers, they] = answered === 1 ? ["1 answer is in", "It names"] : [`${answered} answers are in`, "They name"];
  return isTermNamed
    ? `${answers}. Nothing is marked yet.`
    : `${answers}. ${they} none of the terms we test in full, so nothing is marked yet.`;
}
