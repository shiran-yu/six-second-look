/**
 * The reviewer key of tests/e2e/walkthrough.ts, which looks at an example page of the live site.
 * An answer given on an example with this key is shown to its own browser and to nobody else.
 * It is not a secret: whoever uses it only hides their own answer.
 */
export const ROBOT_REVIEWER_KEY = "walkthrough-robot";

/** Begins the key of a look that "Try to get it twice" opens. Nobody looks at that page. */
export const RACE_KEY_START = "race-";

/** On an example: opened by a program, so it is not a person who is looking. */
export function isNobody(reviewerKey: string): boolean {
  return reviewerKey === ROBOT_REVIEWER_KEY || reviewerKey.startsWith(RACE_KEY_START);
}
