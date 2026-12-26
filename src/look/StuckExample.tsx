import { useEffect, useRef, useState } from "react";
import { BlankPaper } from "../results/BlankPaper.tsx";
import type { StuckLabel } from "../results/StuckLabels.tsx";
import { Link, Sheet } from "../ui/index.ts";

const A4 = { pageWidth: 595, pageHeight: 842 };

// Made up, and from another trade than the examples, so it gives nothing of them away.
const TERMS: readonly StuckLabel[] = [
  { id: "teacher", label: "Teacher", box: { x: 0.12, y: 0.2, width: 0.2, height: 0.02 }, strength: 1 },
  { id: "year", label: "Year 5", box: { x: 0.24, y: 0.45, width: 0.1, height: 0.02 }, strength: 1 },
  { id: "choir", label: "school choir", box: { x: 0.14, y: 0.68, width: 0.2, height: 0.02 }, strength: 1 },
];

// What a reader says of that page, word by word, and the term that is named in full with the word.
const SPOKEN: readonly (readonly [word: string, termId?: string])[] = [
  ["\u201cTeacher,", "teacher"], ["Year"], ["5,", "year"], ["school"], ["choir.\u201d", "choir"],
];
const FIRST_WORD_AFTER_MS = 2_000; // when the print is gone, see blank.css
const NEXT_WORD_AFTER_MS = 420;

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

function Print() {
  return (
    <svg className="look-example__print" viewBox="0 0 595 842" aria-hidden="true">
      {LINES.map(([y, from, to, height = 6]) => (
        <rect key={y} x={from} y={y} width={to - from} height={height} />
      ))}
    </svg>
  );
}

/** What the visitor will get: a page without its print, on which each term lights up as somebody names it. */
export function StuckExample() {
  // On a phone the example is below the first screen, so its print goes when it is seen.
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

  // Without motion everything is said at once.
  const [wordCount, setWordCount] = useState(() =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ? SPOKEN.length : 0,
  );
  useEffect(() => {
    if (!isSeen || wordCount === SPOKEN.length) return;
    const timer = setTimeout(
      () => setWordCount(wordCount + 1),
      wordCount === 0 ? FIRST_WORD_AFTER_MS : NEXT_WORD_AFTER_MS,
    );
    return () => clearTimeout(timer);
  }, [isSeen, wordCount]);
  const named = SPOKEN.slice(0, wordCount).map(([, termId]) => termId);
  const terms = TERMS.filter((term) => named.includes(term.id));

  return (
    <figure ref={figure} className="look-example stack">
      <Sheet {...A4}>
        <Print />
        {isSeen && <BlankPaper {...A4} terms={terms} size={0.072} isOff={false} />}
      </Sheet>
      <figcaption>
        <span className="visually-hidden">{SPOKEN.map(([word]) => word).join(" ")}</span>
        {/* The words to come keep their place, so nothing moves. */}
        <span className="look-example__words" aria-hidden="true">
          {SPOKEN.map(([word], index) => (
            <span key={word} style={index < wordCount ? undefined : { visibility: "hidden" }}>
              {word}{" "}
            </span>
          ))}
        </span>
        A reader says it. The resume's owner sees it.
      </figcaption>
      <p>
        <Link to="/both">Watch what the owner sees</Link>
      </p>
    </figure>
  );
}
