import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { Arrival, Step } from "../../shared/replay.ts";
import { stepsOf } from "../../shared/replay.ts";
import { Button } from "../ui/index.ts";
import { LiveSheet } from "./LiveSheet.tsx";
import type { LiveSheetProps } from "./LiveSheet.tsx";

export interface ReplayProps extends Pick<LiveSheetProps, "page" | "imageUrl" | "marksUntested"> {
  /** By term id, or by the key of printed words. */
  arrivals: readonly Arrival[];
  /** True when the reader is playing back their own answer. */
  secondPerson?: boolean;
  /** Extra controls placed beside "Play it again" in one row. */
  controls?: ReactNode;
}

export function canReplay(arrivals: readonly Arrival[]): boolean {
  return stepsOf(arrivals) !== null;
}

function secondsOf({ after }: Step): string {
  const seconds = Math.max(1, Math.round(after / 1000));
  return seconds === 1 ? "1 second" : `${seconds} seconds`;
}

/** One first answer again: each thing lands on the empty page in the order it came to mind. */
export function Replay({ page, arrivals, secondPerson = false, controls, ...sheet }: ReplayProps) {
  const [steps] = useState(() => stepsOf(arrivals) ?? []);
  const [done, setDone] = useState(0);
  const next = steps[done];
  const whole = useRef<HTMLDivElement>(null);

  // The button that started it is gone.
  useEffect(() => {
    whole.current?.focus({ preventScroll: true });
    whole.current?.scrollIntoView({ block: "nearest" });
  }, []);

  useEffect(() => {
    if (next === undefined) return;
    const timer = setTimeout(() => setDone((count) => count + 1), next.waitMs);
    return () => clearTimeout(timer);
  }, [next]);

  const shown = new Set(steps.slice(0, done).flatMap(({ ids }) => ids));
  const terms = page.terms.filter(({ termId }) => shown.has(termId));
  const printed = page.printed.filter(({ key }) => shown.has(key));
  const last = steps[done - 1];
  const newest = new Set(last?.ids);
  const names = [
    ...terms.filter(({ termId }) => newest.has(termId)),
    ...printed.filter(({ key }) => newest.has(key)),
  ].map(({ label }) => label);

  let caption = secondPerson
    ? "The page is gone, and you begin to remember."
    : "The page is gone, and they begin to remember.";
  if (last !== undefined) caption = `After ${secondsOf(last)}: ${names.join(", ")}.`;
  if (last !== undefined && next === undefined) {
    caption += ` That was the last.${steps.some(({ isShortened }) => isShortened) ? " Long pauses were shortened." : ""}`;
  }

  const again = (
    <Button variant="quiet" busy={next !== undefined} onClick={() => setDone(0)}>
      Play it again
    </Button>
  );

  return (
    <div ref={whole} className="stack stack--tight replay" tabIndex={-1}>
      <LiveSheet {...sheet} page={{ ...page, terms, printed }} caption={caption} skipSweep />
      {controls === undefined ? (
        again
      ) : (
        <div className="cluster sheet-controls">
          {again}
          {controls}
        </div>
      )}
    </div>
  );
}
