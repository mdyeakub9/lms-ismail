import { useId, useState, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { Button } from "./Button.js";
import { Icon, type IconName } from "./Icon.js";
import { Modal } from "./Modal.js";

export function Field({ label, hint, icon, ...input }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; icon?: IconName }) {
  const id = useId();
  const control = <input id={id} aria-describedby={hint ? `${id}-hint` : undefined} {...input} />;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {icon ? <span className="with-icon"><Icon name={icon} />{control}</span> : control}
      {hint ? <small id={`${id}-hint`}>{hint}</small> : null}
    </div>
  );
}

export function TextArea({ label, hint, ...input }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: string }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} rows={5} aria-describedby={hint ? `${id}-hint` : undefined} {...input} />
      {hint ? <small id={`${id}-hint`}>{hint}</small> : null}
    </div>
  );
}

/** Search input with a magnifier. Put it in a form: Enter submits. */
export function SearchInput({ label, ...input }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <span className="search">
      <Icon name="search" />
      <input type="search" placeholder={label} aria-label={label} {...input} />
    </span>
  );
}

/** One choice out of a few, shown as a row of buttons (used for status filters). */
export function Tabs<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="tabs" role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option.value} type="button" aria-pressed={option.value === value} onClick={() => onChange(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** A button that asks "are you sure?" in a modal before it acts (REQ-GLB-011). */
export function ConfirmButton({
  label,
  question,
  cancelLabel,
  onConfirm,
  disabled,
  className = "danger",
  icon,
  iconOnly = false,
}: {
  label: string;
  question: string;
  cancelLabel: string;
  onConfirm: () => void;
  disabled?: boolean;
  className?: string;
  icon?: IconName;
  /** Show only the icon on the page; the modal shows the full label. */
  iconOnly?: boolean;
}) {
  const [asking, setAsking] = useState(false);
  const open = () => setAsking(true);
  const iconProps = icon ? { icon } : {};
  return (
    <>
      {iconOnly ? (
        <Button className="icon-button" aria-label={label} title={label} disabled={disabled} onClick={open} {...iconProps} />
      ) : (
        <Button className={className} disabled={disabled} onClick={open} {...iconProps}>{label}</Button>
      )}
      {asking ? (
        <Modal title={label} closeLabel={cancelLabel} onClose={() => setAsking(false)}>
          <p>{question}</p>
          <div className="modal-actions">
            <Button
              className={className || "primary"}
              disabled={disabled}
              onClick={() => {
                setAsking(false);
                onConfirm();
              }}
            >
              {label}
            </Button>
            <Button onClick={() => setAsking(false)}>{cancelLabel}</Button>
          </div>
        </Modal>
      ) : null}
    </>
  );
}
