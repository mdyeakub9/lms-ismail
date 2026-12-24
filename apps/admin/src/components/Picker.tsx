import { Alert, Button } from "@lms/ui";
import { useId, useState, type KeyboardEvent } from "react";
import { errorText, paymentText as t } from "../lib/messages.js";

export interface PickerItem {
  id: string;
  label: string;
  detail?: string;
}

/** Find one record by typing part of its name, then choose it from the short list. */
export function Picker({
  label,
  placeholder,
  value,
  search,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: PickerItem | null;
  search: (text: string) => Promise<PickerItem[]>;
  onChange: (item: PickerItem | null) => void;
}) {
  const id = useId();
  const [text, setText] = useState("");
  const [items, setItems] = useState<PickerItem[] | null>(null);
  const [error, setError] = useState("");

  const find = () => {
    setError("");
    search(text.trim())
      .then(setItems)
      .catch((e: unknown) => setError(errorText(e)));
  };
  // The picker sits inside a bigger form: Enter searches and must not send that form.
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    find();
  };

  if (value) {
    return (
      <div className="field">
        <strong>{label}</strong>
        <div className="picked">
          <span className="grow">{value.label}{value.detail ? <span className="sub">{value.detail}</span> : null}</span>
          <Button onClick={() => onChange(null)}>{t.change}</Button>
        </div>
      </div>
    );
  }
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="picker-row">
        <input id={id} type="search" value={text} placeholder={placeholder} maxLength={100} onChange={(e) => setText(e.target.value)} onKeyDown={onKey} />
        <Button onClick={find}>{t.find}</Button>
      </div>
      <Alert>{error}</Alert>
      {items ? (
        <ul className="picker-results" aria-live="polite">
          {items.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => onChange(item)}>
                <span className="grow">{item.label}{item.detail ? <span className="sub">{item.detail}</span> : null}</span>
              </button>
            </li>
          ))}
          {items.length === 0 ? <li className="muted">{t.nobody}</li> : null}
        </ul>
      ) : null}
    </div>
  );
}
