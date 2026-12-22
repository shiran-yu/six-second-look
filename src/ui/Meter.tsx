import type { MeterProps } from "./index.ts";

export function Meter({ label, count, total, tone = "remembered", note }: MeterProps) {
  const share = total > 0 ? Math.min(1, Math.max(0, count / total)) : 0;

  return (
    <div className={`meter meter--${tone}`}>
      <div className="meter__strip">
        {share > 0 && (
          <span className="meter__fill" style={{ width: `${share * 100}%` }} aria-hidden="true" />
        )}
        <span className="meter__text">
          {label}
          {note !== undefined && <span className="meter__note"> {note}</span>}
        </span>
      </div>
      <span className="meter__count">
        {count} of {total}
      </span>
    </div>
  );
}
