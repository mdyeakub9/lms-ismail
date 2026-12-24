import type { CourseStatus } from "@lms/shared";
import { Button } from "@lms/ui";
import { useId, useState, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { text } from "../lib/messages.js";

// Small building blocks for this portal's forms and pages.

export function Field({ label, hint, ...input }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} {...input} />
      {hint ? <small>{hint}</small> : null}
    </div>
  );
}

export function TextArea({ label, hint, ...input }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: string }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} rows={5} {...input} />
      {hint ? <small>{hint}</small> : null}
    </div>
  );
}

export function Alert({ kind = "error", children }: { kind?: "error" | "info" | "success"; children: ReactNode }) {
  if (!children) return null;
  return (
    <div className={`alert alert-${kind}`} role={kind === "error" ? "alert" : "status"}>
      {children}
    </div>
  );
}

export function Card({ title, children, actions }: { title?: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="card">
      {title || actions ? (
        <header className="card-head">
          {title ? <h2>{title}</h2> : <span />}
          {actions}
        </header>
      ) : null}
      {children}
    </section>
  );
}

export function StatusBadge({ status }: { status: CourseStatus }) {
  return <span className={`badge badge-${status.toLowerCase()}`}>{text.status[status]}</span>;
}

/** Text typed by a person: always shown as plain text, line breaks kept (REQ-INS-011). */
export function PlainText({ value, empty }: { value: string; empty: string }) {
  return value ? <p className="plain">{value}</p> : <p className="muted">{empty}</p>;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

/** A button that asks "are you sure?" in place before it acts (no browser pop-up). */
export function ConfirmButton({
  label,
  question,
  onConfirm,
  disabled,
  className = "danger",
}: {
  label: string;
  question: string;
  onConfirm: () => void;
  disabled?: boolean;
  className?: string;
}) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return <Button className={className} disabled={disabled} onClick={() => setAsking(true)}>{label}</Button>;
  }
  return (
    <span className="confirm" role="group">
      <span>{question}</span>
      <Button
        className={className}
        disabled={disabled}
        onClick={() => {
          setAsking(false);
          onConfirm();
        }}
      >
        {label}
      </Button>
      <Button onClick={() => setAsking(false)}>{text.common.cancel}</Button>
    </span>
  );
}
