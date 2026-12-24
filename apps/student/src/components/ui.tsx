import { Pager } from "@lms/ui";
import { text } from "../lib/messages.js";

// Small building blocks of this portal only. The shared look is in @lms/ui (REQ-GLB-010).

/** Text typed by a person: always shown as plain text, line breaks kept (REQ-STU-014). */
export function PlainText({ value }: { value: string }) {
  return <p className="plain">{value}</p>;
}

/** Lessons completed out of all lessons, as a bar and in words. */
export function Progress({ done, all }: { done: number; all: number }) {
  const label = text.myCourses.progress(done, all);
  return (
    <div className="course-progress">
      <progress value={done} max={Math.max(1, all)} aria-label={label} />
      <small className="muted">{label}</small>
    </div>
  );
}

export function ListPager({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <Pager
      page={page}
      pages={pages}
      label={text.common.page(page, pages)}
      previousLabel={text.common.previous}
      nextLabel={text.common.next}
      onPage={onPage}
    />
  );
}
