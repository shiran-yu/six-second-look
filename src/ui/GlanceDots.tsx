import type { GlanceDotsProps } from "./index.ts";

export function GlanceDots({ points, description }: GlanceDotsProps) {
  return (
    <div className="glance" role="img" aria-label={description}>
      {points.map(({ id, x, y, tone = "real" }) => (
        <span
          key={id}
          className={`glance__dot glance__dot--${tone}`}
          style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
        />
      ))}
    </div>
  );
}
