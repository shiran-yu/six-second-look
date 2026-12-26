// Twenty requests for one page, sent at the same moment with one ticket.

import { LONGEST_WAIT_MS, glimpseAddress } from "./fetchPage.ts";

export const RUNNERS = 20;
const GOT_THE_PAGE = 200;
const LOOK_IS_OVER = 410;

/** The status the server answered with, or null when no answer came. */
export type RaceAnswer = number | null;

/** Calls `onAnswer` for each request, in the order the answers arrive. */
export async function race(ticket: string, onAnswer: (answer: RaceAnswer) => void): Promise<void> {
  const run = async () => {
    try {
      const response = await fetch(glimpseAddress(ticket), {
        cache: "no-store",
        signal: AbortSignal.timeout(LONGEST_WAIT_MS),
      });
      onAnswer(response.status);
      await response.body?.cancel();
    } catch {
      onAnswer(null);
    }
  };
  await Promise.all(Array.from({ length: RUNNERS }, run));
}

/** What came of it, counted from the answers and never assumed. */
export function raceWords(answers: readonly RaceAnswer[]): string {
  const got = answers.filter((answer) => answer === GOT_THE_PAGE).length;
  const over = answers.filter((answer) => answer === LOOK_IS_OVER).length;
  const other = answers.length - got - over;
  const failed = other === 0 ? "" : ` ${other} got no proper answer, so try again.`;
  return `${got} of ${answers.length} got the page. ${over} got "410 Gone".${failed}`;
}
