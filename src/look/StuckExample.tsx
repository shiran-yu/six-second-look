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

/** What the visitor will get, as a picture: what one person says from memory lights up for another. */
export function StuckExample() {
  // On a phone the large picture is below the first screen, so it starts when it is seen.
  const figure = useRef<HTMLElement>(null);
  const [isSeen, setIsSeen] = useState(() => !("IntersectionObserver" in window));
  useEffect(() => {
    if (isSeen || figure.current === null) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setIsSeen(true);
      },
      { threshold: 0.4 },
    );
    observer.observe(figure.current);
    return () => observer.disconnect();
  }, [isSeen]);

  return (
    <>
      <div className="look-example-small">
        <StuckScene isSmall print={PRINT} />
      </div>
      <figure ref={figure} className={`look-example${isSeen ? "" : " scene-waits"}`}>
        <StuckScene print={PRINT} />
        <figcaption className="look-example__captions">
          <span>After{NBSP}six{NBSP}seconds, the recruiter says what{NBSP}stuck.</span>{" "}
          <span>The{NBSP}resume's{NBSP}owner sees{NBSP}it{NBSP}live.</span>
        </figcaption>
        <p className="look-example__link">
          <Link to="/both">Watch what the owner sees</Link>
        </p>
      </figure>
    </>
  );
}
