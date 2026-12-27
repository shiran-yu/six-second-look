import { useId, useLayoutEffect, useRef } from "react";
import { jobZoneSummary } from "../../shared/fold.ts";
import { Sheet } from "../ui/index.ts";
import type { Box } from "./boxes.ts";
import { paintCoveredPage } from "./canvas.ts";
import type { Cover } from "./CoverEditor.tsx";
import type { PlacedTerm } from "./testTerms.ts";

export interface JobMatchMapProps {
  picture: HTMLCanvasElement;
  covers: readonly Cover[];
  terms: readonly PlacedTerm[];
}

interface PlacedAskedTerm extends PlacedTerm {
  box: Box;
}

function zoneOf(box: Box): "top" | "middle" | "bottom" {
  const center = box.y + box.height * 0.5;
  if (center < 1 / 3) return "top";
  if (center < 2 / 3) return "middle";
  return "bottom";
}

/**
 * Miniature covered page showing where the job posting's terms sit on page one before any human
 * looks. Uses teal outlines only so yellow stays reserved for human memory.
 */
export function JobMatchMap({ picture, covers, terms }: JobMatchMapProps) {
  const headingId = useId();
  const canvas = useRef<HTMLCanvasElement>(null);

  const placedAsked: PlacedAskedTerm[] = terms
    .flatMap((term) =>
      term.asked && term.kind !== "decoy" && term.box !== undefined
        ? [{ ...term, box: term.box }]
        : [],
    )
    .sort((first, second) => first.box.y - second.box.y || first.box.x - second.box.x);

  const hasMarkers = placedAsked.length > 0;

  // Draws through paintCoveredPage so every black cover stays baked into the pixels.
  useLayoutEffect(() => {
    if (!hasMarkers || canvas.current === null) return;
    paintCoveredPage(
      canvas.current,
      picture,
      covers.map((cover) => cover.box),
    );
  }, [hasMarkers, picture, covers]);

  if (!hasMarkers) return null;

  const zones = jobZoneSummary(placedAsked);
  const summaryText = `Where the job's terms sit on page one: ${zones.topThird} in the top third, ${zones.middleThird} in the middle, ${zones.bottomThird} in the bottom third.`;
  const topLabels = placedAsked.filter((term) => zoneOf(term.box) === "top").map((term) => term.label);
  const middleLabels = placedAsked
    .filter((term) => zoneOf(term.box) === "middle")
    .map((term) => term.label);
  const bottomLabels = placedAsked
    .filter((term) => zoneOf(term.box) === "bottom")
    .map((term) => term.label);

  return (
    <figure className="job-map" aria-labelledby={headingId}>
      <div className="job-map__frame">
        <Sheet pageWidth={picture.width} pageHeight={picture.height}>
          <canvas
            ref={canvas}
            className="job-map__canvas"
            role="img"
            aria-label="Page one of your resume with black covers and teal outlines on the job's terms"
          />
          <div className="job-map__guides" aria-hidden="true">
            <span className="job-map__tick job-map__tick--top">Top third</span>
            <span className="job-map__rule job-map__rule--one" />
            <span className="job-map__tick job-map__tick--middle">Middle</span>
            <span className="job-map__rule job-map__rule--two" />
            <span className="job-map__tick job-map__tick--bottom">Bottom third</span>
          </div>
          <div className="job-map__markers" aria-hidden="true">
            {placedAsked.map((term) => (
              <span
                key={term.label}
                className={
                  term.kind === "extra"
                    ? "job-map__marker job-map__marker--extra"
                    : "job-map__marker"
                }
                style={{
                  left: `${term.box.x * 100}%`,
                  top: `${term.box.y * 100}%`,
                  width: `${term.box.width * 100}%`,
                  height: `${term.box.height * 100}%`,
                }}
                title={term.label}
              />
            ))}
          </div>
        </Sheet>
      </div>
      <figcaption className="job-map__body stack stack--tight">
        <h3 id={headingId} className="job-map__title">
          Job-match map
        </h3>
        <p>{summaryText}</p>
        <dl className="job-map__zones">
          <div className="job-map__zone">
            <dt>Top third</dt>
            <dd>{topLabels.length > 0 ? topLabels.join(", ") : "none"}</dd>
          </div>
          <div className="job-map__zone">
            <dt>Middle</dt>
            <dd>{middleLabels.length > 0 ? middleLabels.join(", ") : "none"}</dd>
          </div>
          <div className="job-map__zone">
            <dt>Bottom third</dt>
            <dd>{bottomLabels.length > 0 ? bottomLabels.join(", ") : "none"}</dd>
          </div>
        </dl>
        <p className="muted job-map__note">
          Teal outlines show where this job's terms sit on your covered page before anyone looks.
        </p>
      </figcaption>
    </figure>
  );
}
