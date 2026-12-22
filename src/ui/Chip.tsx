import type { ChipProps } from "./index.ts";

export function Chip({ children, pressed, onToggle, disabled = false }: ChipProps) {
  return (
    <button
      type="button"
      className="chip"
      aria-pressed={pressed}
      disabled={disabled}
      onClick={() => onToggle(!pressed)}
    >
      {/* The tick shows the state without relying on yellow against white. */}
      <svg className="chip__box" viewBox="0 0 18 18" aria-hidden="true">
        <path d="M4 9.5 7.5 13 14 5.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
      </svg>
      <span>{children}</span>
    </button>
  );
}
