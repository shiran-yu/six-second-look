// When a reader first named each thing, and how that is played back.

/** One thing that came up in the first answer: a term, or on a made-up page a run of printed words. */
export interface Moment<TermId extends string = string> {
  termId?: TermId;
  /** Number of the run's first word: see printed.ts. */
  word?: number;
  /** Milliseconds since the look closed. */
  after: number;
}

const MOST_MOMENTS = 200;
const LONGEST_PAUSE_MS = 1_500;
const SHORTEST_PAUSE_MS = 350; // so that each one is seen to arrive

/** Adds what is new. What was named before keeps its time. */
export function withNew<TermId extends string>(
  known: readonly Moment<TermId>[],
  termIds: readonly TermId[],
  words: readonly number[],
  after: number,
): Moment<TermId>[] {
  const terms = new Set(known.map(({ termId }) => termId));
  const starts = new Set(known.map(({ word }) => word));
  return [
    ...known,
    ...termIds.filter((termId) => !terms.has(termId)).map((termId) => ({ termId, after })),
    ...words.filter((word) => !starts.has(word)).map((word) => ({ word, after })),
  ].slice(0, MOST_MOMENTS);
}

/** When a run of printed words came up. Its start can have moved while it was written. */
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
