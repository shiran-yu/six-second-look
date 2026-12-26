// When a reader first named each thing, and how that is played back.

/** One thing that came up in the first answer: a term, or on a made-up page a printed word. */
export interface Moment<TermId extends string = string> {
  termId?: TermId;
  /** Number of a printed word: see printed.ts. */
  word?: number;
  /** Milliseconds since the look closed. */
  after: number;
}

const MOST_MOMENTS = 600; // an answer of 2,000 characters has fewer words
const LONGEST_PAUSE_MS = 1_500;
const SHORTEST_PAUSE_MS = 350; // so that each one is seen to arrive

/** Printed words that follow one another. */
export interface NewRun {
  from: number;
  to: number;
  /** Where the same words were lit before, when the rest of the answer has moved them. */
  movedFrom?: number;
}

/** Adds what is new. What was named before keeps its time. */
export function withNew<TermId extends string>(
  known: readonly Moment<TermId>[],
  termIds: readonly TermId[],
  runs: readonly NewRun[],
  after: number,
): Moment<TermId>[] {
  const terms = new Set(known.map(({ termId }) => termId));
  const times = new Map(known.map((moment) => [moment.word, moment.after]));
  const words = runs.flatMap(({ from, to, movedFrom }) =>
    Array.from({ length: to - from + 1 }, (_, index) => ({
      word: from + index,
      after: (movedFrom === undefined ? undefined : times.get(movedFrom + index)) ?? after,
    })),
  );
  return [
    ...known,
    ...termIds.filter((termId) => !terms.has(termId)).map((termId) => ({ termId, after })),
    ...words.filter(({ word }) => !times.has(word)),
  ].slice(0, MOST_MOMENTS);
}

/** When a run of printed words began to come up. */
export function timeOfRun(moments: readonly Moment[], from: number, to: number): number | null {
  const times = moments.flatMap(({ word, after }) => (word !== undefined && word >= from && word <= to ? [after] : []));
  return times.length === 0 ? null : Math.min(...times);
}

export interface Arrival {
  id: string;
  after: number;
}

export interface Step {
  ids: string[];
  after: number;
  /** How long to wait before it, with long pauses shortened. */
  waitMs: number;
  isShortened: boolean;
}

/** What arrives together makes one step. Null when all of it came at once, because then there is nothing to play. */
export function stepsOf(arrivals: readonly Arrival[]): Step[] | null {
  const times = [...new Set(arrivals.map(({ after }) => after))].sort((one, other) => one - other);
  if (times.length < 2) return null;
  return times.map((after, index) => {
    const pause = after - (times[index - 1] ?? 0);
    return {
      ids: arrivals.filter((arrival) => arrival.after === after).map(({ id }) => id),
      after,
      waitMs: Math.min(LONGEST_PAUSE_MS, Math.max(SHORTEST_PAUSE_MS, pause)),
      isShortened: pause > LONGEST_PAUSE_MS,
    };
  });
}
