import { useEffect, useRef, useState } from "react";
import { Link } from "../ui/index.ts";
import { StuckScene } from "./StuckScene.tsx";

// Lines of print without letters: where each starts and ends, in points of the page.
const LINES: readonly (readonly [y: number, from: number, to: number, height?: number])[] = [
  [62, 60, 250, 16], [90, 60, 330],
  [132, 60, 160, 9], [154, 60, 520], [170, 60, 500], [186, 60, 390],
  [222, 60, 190, 9], [244, 60, 505], [260, 60, 530], [276, 60, 470], [292, 60, 515], [308, 60, 300],
  [344, 60, 175, 9], [366, 60, 525], [382, 60, 490], [398, 60, 510], [414, 60, 420],
  [450, 60, 205, 9], [472, 60, 500], [488, 60, 530], [504, 60, 460], [520, 60, 350],
  [556, 60, 150, 9], [578, 60, 480], [594, 60, 515], [610, 60, 280],
  [646, 60, 185, 9], [668, 60, 440], [684, 60, 505], [700, 60, 330],
];
const PRINT = LINES.map(([y, from, to, height = 6]) => (
  <rect key={y} x={from} y={y} width={to - from} height={height} />
));

// Keeps the lines of the captions whole.
const NBSP = "\u00a0";

/** Stays false until the element is in view and the tab is visible, so the 1-shot motion is not missed. */
function useSeen(target: { readonly current: Element | null }): [boolean, () => void] {
  const [isSeen, setIsSeen] = useState(
    () => !("IntersectionObserver" in window) && document.visibilityState === "visible",
  );
  useEffect(() => {
    if (isSeen || target.current === null) return;
    let inView = !("IntersectionObserver" in window);
    const check = () => {
      if (inView && document.visibilityState === "visible") setIsSeen(true);
    };
    const observer =
      "IntersectionObserver" in window
        ? new IntersectionObserver(
            (entries) => {
              const latest = entries.at(-1);
              if (latest !== undefined) {
                inView = latest.isIntersecting;
                check();
              }
            },
            { threshold: 0.4 },
          )
        : null;
    observer?.observe(target.current);
    document.addEventListener("visibilitychange", check);
    check();
    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", check);
    };
  }, [isSeen, target]);
  return [isSeen, () => setIsSeen(true)];
}

/** What the visitor will get, as a picture: what one person says from memory lights up for another. */
export function StuckExample() {
  // On a phone the large picture is below the first screen, and a background tab is unseen, so each waits.
  const small = useRef<HTMLDivElement>(null);
  const figure = useRef<HTMLElement>(null);
  const [isSmallSeen, markSmallSeen] = useSeen(small);
  const [isSeen, markSeen] = useSeen(figure);
  const [playKey, setPlayKey] = useState(0);

  const replay = () => {
    markSmallSeen();
    markSeen();
    setPlayKey((count) => count + 1);
  };

  return (
    <>
      <div ref={small} className={`look-example-small${isSmallSeen ? "" : " scene-waits"}`}>
        <StuckScene key={playKey} isSmall print={PRINT} />
      </div>
      <figure ref={figure} className={`look-example${isSeen ? "" : " scene-waits"}`}>
        <StuckScene key={playKey} print={PRINT} />
        <figcaption className="look-example__captions">
          <span>After{NBSP}six{NBSP}seconds, the recruiter says what{NBSP}stuck.</span>{" "}
          <span>The{NBSP}resume's{NBSP}owner sees{NBSP}it{NBSP}live.</span>
        </figcaption>
        <p className="look-example__link">
          <Link to="/both">Watch what the owner sees</Link>
          <button
            type="button"
            className="scene-replay"
            aria-label="Replay the illustration"
            onClick={replay}
          >
            Replay
          </button>
        </p>
      </figure>
    </>
  );
}
