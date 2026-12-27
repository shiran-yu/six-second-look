// Geometric fold reach and vertical job-term zones on page one. Pure TypeScript, no external imports.

export interface Stretch {
  top: number;
  bottom: number;
}

export interface FoldSummary {
  medianBottom: number;
  reachedEndCount: number;
  measuredCount: number;
}

export interface FoldTerm {
  label: string;
  asked: boolean;
  box?: { y: number; height: number } | null;
}

export interface JobZoneSummary {
  topThird: number;
  middleThird: number;
  bottomThird: number;
  total: number;
}

export const FOLD_MIN_ANSWERS = 3;
export const FOLD_HIDE_AT = 0.96;
export const REACHED_END_AT = 0.98;

function clampUnit(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function verticalCenter(box: { y: number; height: number }): number {
  return box.y + box.height * 0.5;
}

/**
 * Exact median of how far down page one real reviewers reached, from clamped [0, 1] bottom values.
 * Returns null when no stretches were measured.
 */
export function medianFold(stretches: readonly Stretch[]): FoldSummary | null {
  const bottoms = stretches
    .flatMap((stretch) => (Number.isNaN(stretch.bottom) ? [] : [clampUnit(stretch.bottom)]))
    .sort((first, second) => first - second);
  const measuredCount = bottoms.length;
  if (measuredCount === 0) return null;

  const middle = Math.floor(measuredCount / 2);
  const upper = bottoms[middle] ?? 0;
  const medianBottom =
    measuredCount % 2 === 1 ? upper : ((bottoms[middle - 1] ?? upper) + upper) / 2;
  const reachedEndCount = bottoms.filter((bottom) => bottom >= REACHED_END_AT).length;

  return { medianBottom, reachedEndCount, measuredCount };
}

/** Counts placed job-asked terms by vertical third of page one. */
export function jobZoneSummary(terms: readonly FoldTerm[]): JobZoneSummary {
  let topThird = 0;
  let middleThird = 0;
  let bottomThird = 0;

  for (const term of terms) {
    if (!term.asked || term.box === null || term.box === undefined) continue;
    const center = verticalCenter(term.box);
    if (center < 1 / 3) topThird += 1;
    else if (center < 2 / 3) middleThird += 1;
    else bottomThird += 1;
  }

  return {
    topThird,
    middleThird,
    bottomThird,
    total: topThird + middleThird + bottomThird,
  };
}

/** Placed job-asked terms whose vertical center sits below `medianBottom`. */
export function termsBelowFold<Term extends FoldTerm>(
  terms: readonly Term[],
  medianBottom: number,
): Term[] {
  const fold = clampUnit(medianBottom);
  return terms.filter(
    (term) =>
      term.asked &&
      term.box !== null &&
      term.box !== undefined &&
      verticalCenter(term.box) > fold,
  );
}
