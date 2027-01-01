import type { ReactNode } from "react";
import { IconButton } from "./Button.js";
import { Icon } from "./Icon.js";
import { pageNumbers } from "./page-numbers.js";
import { steadyIndex } from "./steady.js";

const ALERT_ICON = { error: "warn", info: "info", success: "check" } as const;

export function Alert({ kind = "error", children }: { kind?: "error" | "info" | "success"; children: ReactNode }) {
  if (!children) return null;
  return (
    <div className={`alert alert-${kind}`} role={kind === "error" ? "alert" : "status"}>
      <Icon name={ALERT_ICON[kind]} />
      <div>{children}</div>
    </div>
  );
}

export function Card({ title, children, actions, flush = false }: { title?: string; children: ReactNode; actions?: ReactNode; /** No inner padding (for tables). */ flush?: boolean }) {
  return (
    <section className={flush ? "card card-flush" : "card"}>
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

export type Tone = "ok" | "warn" | "bad" | "info" | "neutral";

export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

/** Page title with an optional count, line of help, status badge, link above and buttons. */
export function PageHeader({
  title,
  count,
  help,
  badge,
  back,
  actions,
}: {
  title: string;
  count?: number | undefined;
  help?: ReactNode;
  badge?: ReactNode;
  back?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="page-head">
      <div>
        {back ? <div className="back">{back}</div> : null}
        <div className="title-row">
          <h1>{title}</h1>
          {count === undefined ? null : <span className="count">{count.toLocaleString("en")}</span>}
          {badge}
        </div>
        {help ? <p className="muted">{help}</p> : null}
      </div>
      {actions ? <div className="actions">{actions}</div> : null}
    </header>
  );
}

/** Grey blocks in the place of what is loading. */
export function Skeleton({ label, rows = 3 }: { label: string; rows?: number }) {
  return (
    <div className="skeleton" role="status">
      {Array.from({ length: rows }, (_, i) => <span key={i} />)}
      <p className="sr-only">{label}</p>
    </div>
  );
}

export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return words
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? "")
    .join("")
    .toUpperCase();
}

export function Avatar({ name }: { name: string }) {
  return <span className={`avatar avatar-${steadyIndex(name, 5)}`} aria-hidden="true">{initials(name)}</span>;
}

/** The first letter of a subject in a small tile, in front of its name. */
export function SubjectMark({ name }: { name: string }) {
  return <span className="subject-mark" aria-hidden="true">{Array.from(initials(name))[0]}</span>;
}

/** Initials with a name and a second line (usually the email). */
export function Person({ name, children, detail }: { name: string; /** The name as shown, e.g. a link. Defaults to plain text. */ children?: ReactNode; detail?: ReactNode }) {
  return (
    <span className="person">
      <Avatar name={name} />
      <span>
        <strong>{children ?? name}</strong>
        {detail ? <small>{detail}</small> : null}
      </span>
    </span>
  );
}

/** Under a list with more than one page: what is shown, and a button for each page. */
export function Pager({
  page,
  pageSize,
  total,
  label,
  rangeLabel,
  pageLabel,
  previousLabel,
  nextLabel,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  label: string;
  rangeLabel: (from: number, to: number, total: number) => string;
  pageLabel: (page: number) => string;
  previousLabel: string;
  nextLabel: string;
  onPage: (page: number) => void;
}) {
  const pages = Math.ceil(total / pageSize);
  if (pages <= 1) return null;
  return (
    <nav className="pager" aria-label={label}>
      <span className="muted">{rangeLabel(Math.min(total, (page - 1) * pageSize + 1), Math.min(total, page * pageSize), total)}</span>
      <span className="pages">
        <IconButton icon="back" label={previousLabel} disabled={page <= 1} onClick={() => onPage(page - 1)} />
        {pageNumbers(page, pages).map((n, i) =>
          n === "gap" ? (
            <span key={`gap-${i}`} className="page-gap" aria-hidden="true">…</span>
          ) : (
            <button key={n} type="button" aria-label={pageLabel(n)} aria-current={n === page ? "page" : undefined} onClick={() => onPage(n)}>{n}</button>
          ),
        )}
        <IconButton icon="next" label={nextLabel} disabled={page >= pages} onClick={() => onPage(page + 1)} />
      </span>
    </nav>
  );
}

export type SplitPart = { label: string; value: number; tone: "ok" | "warn" | "bad" };

/** A thin bar split by status. The numbers are always written next to it, so it is hidden from screen readers. */
export function SplitBar({ parts }: { parts: readonly SplitPart[] }) {
  return (
    <div className="split-bar" aria-hidden="true">
      {parts.filter((part) => part.value > 0).map((part) => (
        <span key={part.label} className={`split-${part.tone}`} style={{ flexGrow: part.value }} />
      ))}
    </div>
  );
}
