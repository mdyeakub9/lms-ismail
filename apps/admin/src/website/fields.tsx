import { BUTTON_TARGETS, WEBSITE_TEXT_LIMITS as L, type ButtonTarget } from "@lms/shared";
import { Button, Field, IconButton, Tabs, TextArea } from "@lms/ui";
import { useId, type ReactNode } from "react";
import { websiteText as t } from "../lib/messages.js";

// Form pieces of the website builder (REQ-ADM-032). Every change goes to the preview at once.

type TextProps = { label: string; value: string; max: number; onChange: (value: string) => void; required?: boolean; hint?: string };

export function Text({ value, max, onChange, hint, ...props }: TextProps & { type?: "text" | "email" | "tel" }) {
  return <Field {...props} value={value} maxLength={max} hint={hint ?? t.upTo(max)} onChange={(e) => onChange(e.target.value)} />;
}

export function LongText({ value, max, onChange, hint, rows = 4, ...props }: TextProps & { rows?: number }) {
  return <TextArea {...props} rows={rows} value={value} maxLength={max} hint={hint ?? t.upTo(max)} onChange={(e) => onChange(e.target.value)} />;
}

export function Select<T extends string | number>({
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
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        value={String(value)}
        onChange={(e) => {
          const chosen = options.find((option) => String(option.value) === e.target.value);
          if (chosen) onChange(chosen.value);
        }}
      >
        {options.map((option) => <option key={option.value} value={String(option.value)}>{option.label}</option>)}
      </select>
    </div>
  );
}

/** One of two or three choices, in a row. */
export function Choice<T extends string>({ label, ...props }: { label: string; value: T; options: readonly { value: T; label: string }[]; onChange: (value: T) => void }) {
  return (
    <div className="field">
      <span className="field-label" aria-hidden="true">{label}</span>
      <Tabs label={label} {...props} />
    </div>
  );
}

export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

const TARGETS = BUTTON_TARGETS.map((value) => ({ value, label: t.targets[value] }));

type ButtonValue = { label: string; target: ButtonTarget };

export function ButtonFields({ title, value, onChange }: { title: string; value: ButtonValue; onChange: (value: ButtonValue) => void }) {
  return (
    <fieldset className="group">
      <legend>{title}</legend>
      <Text label={t.fields.label} value={value.label} max={L.button} hint={t.noButton} onChange={(label) => onChange({ ...value, label })} />
      <Select label={t.leadsTo} value={value.target} options={TARGETS} onChange={(target) => onChange({ ...value, target })} />
    </fieldset>
  );
}

/** A list of the same small forms: advantages, steps, numbers, opinions, questions. */
export function Items<T>({
  items,
  max,
  name,
  empty,
  onChange,
  children,
}: {
  items: readonly T[];
  max: number;
  name: string;
  empty: T;
  onChange: (items: T[]) => void;
  children: (item: T, set: (item: T) => void) => ReactNode;
}) {
  const swapUp = (i: number) => onChange(items.map((item, n) => (n === i - 1 ? items.at(i) : n === i ? items.at(i - 1) : item) as T));
  return (
    <>
      {items.map((item, i) => (
        // The list has no IDs of its own: the place is the identity, and every field is controlled.
        <fieldset key={i} className="group">
          <legend>{name} {i + 1}</legend>
          <div className="group-tools">
            {i > 0 ? <IconButton icon="up" label={`${t.moveUp}: ${name} ${i + 1}`} onClick={() => swapUp(i)} /> : null}
            <IconButton icon="trash" label={`${t.remove}: ${name} ${i + 1}`} onClick={() => onChange(items.filter((_, n) => n !== i))} />
          </div>
          {children(item, (next) => onChange(items.map((old, n) => (n === i ? next : old))))}
        </fieldset>
      ))}
      {items.length < max ? (
        <Button icon="plus" onClick={() => onChange([...items, empty])}>{t.addItem(name)}</Button>
      ) : (
        <p className="muted">{t.itemsFull(max)}</p>
      )}
    </>
  );
}
