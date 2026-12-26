import { Fragment } from "react";
import type { CSSProperties } from "react";
import type { FractionalBox, HighlightLayerProps } from "./index.ts";

// One person in twenty must still leave a visible mark.
const faintestMark = 0.25;

function markOpacity(strength: number): number {
  const share = Math.min(1, Math.max(0, strength));
  return faintestMark + (1 - faintestMark) * share;
}

function percent(fraction: number): string {
  return `${fraction * 100}%`;
}

// The label sits above its box, or below when the box touches the top of the page.
function labelPlace({ x, y, width, height }: FractionalBox): CSSProperties {
  const vertical = y < 0.05 ? { top: percent(y + height) } : { bottom: percent(1 - y) };
  const horizontal = x > 0.6 ? { right: percent(1 - x - width) } : { left: percent(x) };
  return { ...vertical, ...horizontal };
}

export function HighlightLayer({ boxes, description }: HighlightLayerProps) {
  return (
    <div className="highlights" role="img" aria-label={description}>
      {boxes.map(({ id, box, strength, tone, isUntested, label }) => {
        const resolved = tone ?? (isUntested ? "untested" : "remembered");
        const className =
          strength === 0
            ? "highlight highlight--unmarked"
            : resolved === "untested"
              ? "highlight highlight--untested"
              : resolved === "picked"
                ? "highlight highlight--picked"
                : "highlight";
        return (
          <Fragment key={id}>
            <div
              className={className}
              style={
                {
                  left: percent(box.x),
                  top: percent(box.y),
                  width: percent(box.width),
                  height: percent(box.height),
                  "--strength": markOpacity(strength),
                } as CSSProperties
              }
            />
            {label !== undefined && (
              <span className="highlight__label" style={labelPlace(box)}>
                {label}
              </span>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}
