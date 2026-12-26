import type { ReactNode } from "react";
import { Hand, Owner, Reader } from "./StuckPeople.tsx";
import "./stuck-scene.css";

/** One remembered term: a ribbon from the reader's mouth that ends as a mark on the page. */
interface Said {
  label: string;
  /** From inside the mouth, between the lips, round the mark. */
  ribbon: string;
  x: number;
  y: number;
}

// Made up, and from another trade than the examples, so it gives nothing of them away.
const SAID: readonly Said[] = [
  { label: "Teacher", ribbon: "M145 305.5Q149 301 156 301C203 300 193 194 240 194L354 197L347 231L236 228C212 227 210 303 156 304Z", x: 240, y: 221 },
  { label: "Year 5", ribbon: "M145 305.5L156 303.5C198 303 222 267 262 267L358 270L351 304L256 301C228 301 204 307 156 307.5Z", x: 268, y: 294 },
  { label: "school choir", ribbon: "M145 305.5L156 307C205 307 206 339 240 339L404 342L397 376L234 373C204 372 202 311 156 310Q149 310 145 305.5Z", x: 240, y: 366 },
];
const SAID_SMALL: readonly Said[] = [
  { label: "Teacher", ribbon: "M145 305Q149 302 156 302C194 302 188 270 220 270L407 274L397 332L212 328C190 327 194 308 156 308Q149 308 145 305Z", x: 221, y: 317 },
];

export interface StuckSceneProps {
  /** The faces and one word, for the little room that a phone has. */
  isSmall?: boolean;
  /** Lines of print, in points of an A4 page. */
  print: ReactNode;
}

/** The reader says it, the mark lands on the page between them, and the owner sees it. Moves once, then rests. */
export function StuckScene({ isSmall = false, print }: StuckSceneProps) {
  return (
    <svg
      className={`scene${isSmall ? " scene--small" : ""}`}
      viewBox={isSmall ? "0 86 600 290" : "20 0 560 585"} // a narrow window may cut 20 at each side
      preserveAspectRatio="xMidYMax meet"
      aria-hidden="true"
    >
      {/* The walls go on above the picture, for a paper that is higher, and a little past its other edges. */}
      <svg x="-8" y="-400" width="304" height="993" viewBox="-8 -400 304 993">
        <rect className="scene-light" x="-8" y="-400" width="304" height="993" />
        <Reader />
      </svg>
      <svg x="304" y="-400" width="304" height="993" viewBox="0 -400 304 993">
        <rect className="scene-deep" y="-400" width="304" height="993" />
        <g transform="translate(296 0) scale(-1 1)">
          <Owner />
        </g>
      </svg>
      <g transform="translate(194 146) scale(0.3697)">
        <rect className="scene-paper" width="595" height="842" />
        <g className="scene-trace">{print}</g>
        <g className="scene-print">
          <rect className="scene-paper" width="595" height="842" />
          {print}
        </g>
      </g>
      {(isSmall ? SAID_SMALL : SAID).map(({ label, ribbon, x, y }) => (
        <g key={label} className="scene-said">
          <path d={ribbon} />
          <text x={x} y={y}>
            {label}
          </text>
        </g>
      ))}
      <Hand />
    </svg>
  );
}
