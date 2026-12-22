import { useId } from "react";
import type { ChoiceProps } from "./index.ts";

export function Choice<Value extends string>({
  legend,
  options,
  value,
  onChange,
  layout = "stack",
  disabled = false,
}: ChoiceProps<Value>) {
  const groupName = useId();

  return (
    <fieldset className={`choice choice--${layout}`} disabled={disabled}>
      <legend className="choice__legend">{legend}</legend>
      <div className="choice__options">
        {options.map((option) => (
          <label key={option.value} className="choice__option">
            <input
              className="choice__input"
              type="radio"
              name={groupName}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            <span className="choice__face">
              <span className="choice__dot" />
              <span>
                {option.label}
                {option.hint !== undefined && <span className="choice__hint">{option.hint}</span>}
              </span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
