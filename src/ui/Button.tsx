import type { MouseEvent } from "react";
import { Link } from "../router.tsx";
import type { ButtonProps } from "./index.ts";

export function Button({
  children,
  variant = "primary",
  size = "regular",
  to,
  type = "button",
  onClick,
  disabled = false,
  busy = false,
}: ButtonProps) {
  const className = `button button--${variant} button--${size}`;

  if (to !== undefined) {
    return (
      <Link to={to} className={className}>
        {children}
      </Link>
    );
  }

  const press = (event: MouseEvent<HTMLButtonElement>) => {
    if (busy) {
      // A busy submit button must not send its form a second time.
      event.preventDefault();
      return;
    }
    onClick?.();
  };

  return (
    <button
      type={type}
      className={className}
      disabled={disabled}
      aria-disabled={busy ? true : undefined}
      aria-busy={busy ? true : undefined}
      onClick={press}
    >
      {children}
    </button>
  );
}
