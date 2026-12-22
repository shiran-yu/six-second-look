import { useEffect, useRef, useState } from "react";
import type { StopwatchRingProps } from "./index.ts";

// Spoken three times only, so a screen reader is not still talking when the look ends.
function spokenTime(secondsLeft: number, totalSeconds: number): string {
  if (secondsLeft === 0) return "Time is up";
  const halfway = Math.ceil(totalSeconds / 2);
  if (secondsLeft <= halfway) return `${halfway} seconds left`;
  return `${totalSeconds} seconds on the clock`;
}

export function StopwatchRing({
  deadline,
  durationMs = 6000,
  onDone,
  size = "regular",
}: StopwatchRingProps) {
  const totalSeconds = Math.ceil(durationMs / 1000);
  const [secondsLeft, setSecondsLeft] = useState(totalSeconds);
  const arc = useRef<SVGCircleElement>(null);
  const latestOnDone = useRef(onDone);

  useEffect(() => {
    latestOnDone.current = onDone;
  }, [onDone]);

  useEffect(() => {
    const showRemaining = (remainingMs: number) => {
      const fractionLeft = Math.min(1, remainingMs / durationMs);
      // A negative offset empties the ring clockwise from twelve.
      arc.current?.setAttribute("stroke-dashoffset", String(fractionLeft - 1));
    };

    if (deadline === null) {
      setSecondsLeft(totalSeconds);
      showRemaining(durationMs);
      return;
    }

    const stepBySecond = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    const tick = () => {
      const remainingMs = Math.max(0, deadline - performance.now());
      const seconds = Math.min(totalSeconds, Math.ceil(remainingMs / 1000));
      setSecondsLeft(seconds);
      showRemaining(stepBySecond ? seconds * 1000 : remainingMs);
      if (remainingMs > 0) frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [deadline, durationMs, totalSeconds]);

  // Frames stop in a background tab. A timer does not, so the look still ends on time.
  useEffect(() => {
    if (deadline === null) return;
    const timer = setTimeout(
      () => latestOnDone.current?.(),
      Math.max(0, deadline - performance.now()),
    );
    return () => clearTimeout(timer);
  }, [deadline]);

  return (
    <div className={`stopwatch stopwatch--${size}`}>
      <svg className="stopwatch__dial" viewBox="0 0 100 100" aria-hidden="true">
        <circle className="stopwatch__track" cx="50" cy="50" r="46" />
        <circle
          ref={arc}
          className="stopwatch__arc"
          cx="50"
          cy="50"
          r="46"
          pathLength={1}
          strokeDasharray={1}
        />
      </svg>
      <span className="stopwatch__seconds" aria-hidden="true">
        {secondsLeft}
      </span>
      <p className="visually-hidden" aria-live="polite" aria-atomic="true">
        {deadline === null ? "" : spokenTime(secondsLeft, totalSeconds)}
      </p>
    </div>
  );
}
