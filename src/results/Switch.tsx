import "./switch.css";

export interface SwitchProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function Switch({ label, checked, onChange }: SwitchProps) {
  return (
    <label className="results-switch">
      <input
        type="checkbox"
        role="switch"
        className="results-switch__input"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="results-switch__track" aria-hidden="true" />
      <span>{label}</span>
    </label>
  );
}
