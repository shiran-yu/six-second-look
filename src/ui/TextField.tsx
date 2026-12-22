import { useId } from "react";
import type { TextFieldProps } from "./index.ts";

export function TextField({
  label,
  value,
  onChange,
  type = "text",
  name,
  placeholder,
  hint,
  error = null,
  required = false,
  disabled = false,
  autoComplete,
  maxLength,
}: TextFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const problemId = `${id}-problem`;
  const hasProblem = error !== null && error !== "";
  const describedBy = [hint !== undefined ? hintId : null, hasProblem ? problemId : null]
    .filter((part) => part !== null)
    .join(" ");

  return (
    <div className={hasProblem ? "field field--problem" : "field"}>
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="field__control"
        type={type}
        name={name}
        value={value}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        autoComplete={autoComplete}
        maxLength={maxLength}
        aria-invalid={hasProblem ? true : undefined}
        aria-describedby={describedBy === "" ? undefined : describedBy}
        onChange={(event) => onChange(event.target.value)}
      />
      {hint !== undefined && (
        <p id={hintId} className="field__hint">
          {hint}
        </p>
      )}
      {hasProblem && (
        <p id={problemId} className="field__problem" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
