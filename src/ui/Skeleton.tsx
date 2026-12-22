import type { SkeletonProps } from "./index.ts";

export function Skeleton({ shape = "lines", lines = 3 }: SkeletonProps) {
  return (
    <div className="skeleton" role="status">
      <span className="visually-hidden">Loading</span>
      {shape === "sheet" ? (
        <div className="skeleton__sheet" />
      ) : (
        Array.from({ length: lines }, (_, line) => <div key={line} className="skeleton__line" />)
      )}
    </div>
  );
}
