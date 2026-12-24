import type { CourseStatus } from "@lms/shared";
import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { courseText } from "../lib/messages.js";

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

const STATUS_TEXT = { active: "Active", blocked: "Blocked", invited: "Waiting for password" } as const;

export function StatusBadge({ status }: { status: keyof typeof STATUS_TEXT }) {
  return <span className={`badge badge-${status}`}>{STATUS_TEXT[status]}</span>;
}

export function CourseStatusBadge({ status }: { status: CourseStatus }) {
  return <span className={`badge badge-course-${status.toLowerCase()}`}>{courseText.status[status]}</span>;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}
