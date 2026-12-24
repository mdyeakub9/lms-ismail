import { formatMoney, type DashboardResponse } from "@lms/shared";
import { Alert, Icon, PageHeader, SplitBar, type IconName } from "@lms/ui";
import { courseText, paymentText, text } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

const t = text.dashboard;

// REQ-ADM-014, 021, 023: counts by status, and income (REQ-ADM-044).
export function DashboardPage() {
  const { api } = useSession();
  const { data, error } = useLoad("dashboard", () => api.get<DashboardResponse>("/admin/dashboard"));

  return (
    <>
      <PageHeader title={t.title} help={t.help} />
      <Alert>{error}</Alert>
      <div className="dash-people">
        <PeoplePanel strong title={text.nav.students} href="/students" counts={data?.students} />
        <PeoplePanel title={text.nav.instructors} href="/instructors" counts={data?.instructors} />
      </div>
      <div className="dash-row">
        <Total group={courseText.dashboardTitle} label={courseText.dashboardInReview} value={show(data?.courses.inReview)} href="/courses?status=IN_REVIEW" />
        <Total group={courseText.dashboardTitle} label={courseText.dashboardPublished} value={show(data?.courses.published)} href="/courses?status=PUBLISHED" />
      </div>
      <div className="dash-row">
        <Total group={paymentText.title} label={paymentText.dashboardPending} value={show(data?.payments.pending)} href="/payments?status=PENDING" />
        <Total group={paymentText.dashboardIncome} label={paymentText.dashboardMonth} value={money(data?.payments, "incomeThisMonthMinor")} href="/payments?status=CONFIRMED" />
        <Total group={paymentText.dashboardIncome} label={paymentText.dashboardTotal} value={money(data?.payments, "incomeTotalMinor")} href="/payments?status=CONFIRMED" />
      </div>
      <div className="dash-row">
        <Shortcut icon="plus" title={t.addStudent} help={t.addStudentHelp} href="/students?add=1" />
        <Shortcut icon="upload" title={t.import} help={t.importHelp} href="/students/import" />
        <Shortcut icon="book" title={t.reviewCourses} help={t.reviewCoursesHelp} href="/courses" />
      </div>
    </>
  );
}

const show = (value: number | undefined) => (value === undefined ? "…" : value.toLocaleString("en"));

function money(totals: DashboardResponse["payments"] | undefined, field: "incomeThisMonthMinor" | "incomeTotalMinor"): string {
  if (!totals) return "…";
  return formatMoney(field === "incomeTotalMinor" ? totals.incomeTotalMinor : totals.incomeThisMonthMinor, totals.currency);
}

function PeoplePanel({
  title,
  href,
  counts,
  strong = false,
}: {
  title: string;
  href: string;
  counts: DashboardResponse["students"] | undefined;
  strong?: boolean;
}) {
  const rows = [
    { status: "active", tone: "ok" },
    { status: "invited", tone: "warn" },
    { status: "blocked", tone: "bad" },
  ] as const;
  return (
    <section className={strong ? "card people-panel people-panel-strong" : "card people-panel"}>
      <h2>{title}</h2>
      <p className="total">{show(counts && counts.active + counts.invited + counts.blocked)}</p>
      <SplitBar parts={rows.map((row) => ({ label: row.status, tone: row.tone, value: counts?.[row.status] ?? 0 }))} />
      <ul>
        {rows.map((row) => (
          <li key={row.status}>
            <Link href={`${href}?status=${row.status}`}>
              <span className={`dot split-${row.tone}`} />
              <span className="grow">{text.status[row.status]}</span>
              <strong>{show(counts?.[row.status])}</strong>
              <Icon name="next" size={18} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Total({ group, label, value, href }: { group: string; label: string; value: string; href: string }) {
  return (
    <Link href={href} className="card course-count">
      <span className="grow">
        <small>{group}</small>
        <strong>{label}</strong>
      </span>
      <span className={value.length > 7 ? "value value-long" : "value"}>{value}</span>
      <Icon name="next" size={18} />
    </Link>
  );
}

function Shortcut({ icon, title, help, href }: { icon: IconName; title: string; help: string; href: string }) {
  return (
    <Link href={href} className="card shortcut">
      <span className="shortcut-icon"><Icon name={icon} size={22} /></span>
      <span>
        <strong>{title}</strong>
        <small>{help}</small>
      </span>
    </Link>
  );
}
