import { formatMoney, formatMoneyShort, type AdminPayment, type DashboardResponse, type Page } from "@lms/shared";
import { Alert, AreaChart, Card, Icon, PageHeader, Person, SplitBar, Tabs, type IconName, type Tone } from "@lms/ui";
import { useState } from "react";
import { boughtNames, formatDate, PaymentStatusBadge } from "../components/ui.js";
import { paymentText, text } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

const t = text.dashboard;
const LATEST = "/admin/payments?page=1&pageSize=5";

// REQ-ADM-026: numbers, the last 30 days, what waits for the admin, and recent payments (the API puts waiting ones first).
export function DashboardPage() {
  const { api } = useSession();
  const { data: loaded, error } = useLoad("dashboard", () => api.get<DashboardResponse>("/admin/dashboard"));
  const data = loaded ?? undefined;
  const { data: latest, error: latestError } = useLoad(LATEST, () => api.get<Page<AdminPayment>>(LATEST));

  return (
    <>
      <PageHeader
        title={t.title}
        help={t.help}
        actions={
          <>
            <Link href="/students/import" className="button"><Icon name="upload" size={18} />{t.import}</Link>
            <Link href="/students?add=1" className="button primary"><Icon name="plus" size={18} />{t.addStudent}</Link>
          </>
        }
      />
      <Alert>{error}</Alert>
      <div className="card stats">
        <Stat label={text.nav.students} value={show(total(data?.students))} note={t.active(show(data?.students.active))} href="/students" />
        <Stat label={t.incomeMonth} value={money(data, "incomeThisMonthMinor")} note={t.incomeTotal(money(data, "incomeTotalMinor"))} href="/payments?status=CONFIRMED" />
        <Stat label={t.published} value={show(data?.courses.published)} note={t.drafts(show(data?.courses.draft))} href="/courses?status=PUBLISHED" />
        <Stat label={text.nav.instructors} value={show(total(data?.instructors))} note={t.active(show(data?.instructors.active))} href="/instructors" />
      </div>
      <div className="with-aside">
        <div className="stack">
          <Trend data={data} />
          <Card flush title={t.latestPayments} actions={<Link href="/payments" className="text-link">{t.allPayments}<Icon name="next" size={16} /></Link>}>
            <Alert>{latestError}</Alert>
            <LatestPayments payments={latest?.items} />
          </Card>
        </div>
        <div className="stack">
          <Card flush title={t.todoTitle}>
            <ul className="todo">
              <Todo icon="wallet" tone="warn" title={t.todoPayments} help={t.todoPaymentsHelp} count={data?.payments.pending} href="/payments?status=PENDING" />
              <Todo icon="book" tone="info" title={t.todoDrafts} help={t.todoDraftsHelp} count={data?.courses.draft} href="/courses?status=DRAFT" />
              <Todo icon="mail" tone="neutral" title={t.todoInvites} help={t.todoInvitesHelp} count={data?.students.invited} href="/students?status=invited" />
            </ul>
          </Card>
          <Card title={t.accounts}>
            <Accounts title={text.nav.students} href="/students" counts={data?.students} />
            <Accounts title={text.nav.instructors} href="/instructors" counts={data?.instructors} />
          </Card>
        </div>
      </div>
    </>
  );
}

const show = (value: number | undefined) => (value === undefined ? "…" : value.toLocaleString("en"));
const total = (counts: DashboardResponse["students"] | undefined) => counts && counts.active + counts.invited + counts.blocked;

function money(data: DashboardResponse | undefined, field: "incomeThisMonthMinor" | "incomeTotalMinor"): string {
  return data ? formatMoney(data.payments[field], data.payments.currency) : "…";
}

function Stat({ label, value, note, href }: { label: string; value: string; note: string; href: string }) {
  return (
    <Link href={href} className="stat">
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{note}</small>
    </Link>
  );
}

const dayLabel = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", timeZone: "UTC" });

function Trend({ data }: { data: DashboardResponse | undefined }) {
  const [shown, setShown] = useState<"income" | "students">("income");
  const income = shown === "income";
  const days = data?.trend ?? [];
  const currency = data?.payments.currency ?? "BDT";
  const words = (value: number) => (income ? formatMoney(value, currency) : value.toLocaleString("en"));
  const points = days.map((day) => {
    const value = income ? day.incomeMinor : day.newStudents;
    return { label: dayLabel.format(new Date(day.date)), value, text: words(value) };
  });
  const title = income ? t.trendIncome : t.trendStudents;
  return (
    <Card
      flush
      title={t.trendTitle}
      actions={
        <Tabs
          label={t.trendChoice}
          value={shown}
          options={[{ value: "income", label: t.income }, { value: "students", label: t.newStudents }]}
          onChange={setShown}
        />
      }
    >
      <p className="trend-sum">
        <strong>{data ? words(points.reduce((sum, p) => sum + p.value, 0)) : "…"}</strong>
        <span className="muted">{title}</span>
      </p>
      <AreaChart
        points={points}
        title={title}
        dayLabel={t.day}
        valueLabel={income ? t.income : t.newStudents}
        formatTick={(value) => income ? formatMoneyShort(value, currency) : value.toLocaleString("en")}
      />
    </Card>
  );
}

function LatestPayments({ payments }: { payments: readonly AdminPayment[] | undefined }) {
  if (!payments) return null;
  if (payments.length === 0) return <p className="empty">{t.noPayments}</p>;
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th scope="col">{paymentText.colStudent}</th>
            <th scope="col">{paymentText.colAmount}</th>
            <th scope="col">{paymentText.colStatus}</th>
            <th scope="col">{paymentText.colDate}</th>
          </tr>
        </thead>
        <tbody>
          {payments.map((payment) => (
            <tr key={payment.id}>
              <th scope="row">
                <Person name={payment.student.name} detail={boughtNames(payment).join(" + ")}>
                  <Link href={`/payments/${payment.id}`} aria-label={paymentText.open(payment.student.name)}>{payment.student.name}</Link>
                </Person>
              </th>
              <td className="amount">{formatMoney(payment.amountMinor, payment.currency)}</td>
              <td><PaymentStatusBadge status={payment.status} /></td>
              <td className="nowrap muted">{formatDate(payment.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Todo({ icon, tone, title, help, count, href }: { icon: IconName; tone: Exclude<Tone, "bad">; title: string; help: string; count: number | undefined; href: string }) {
  return (
    <li>
      <Link href={href}>
        <span className={`tile tile-${count === 0 ? "neutral" : tone}`}><Icon name={icon} size={18} /></span>
        <span className="grow"><strong>{title}</strong><small>{help}</small></span>
        <span className="count">{show(count)}</span>
      </Link>
    </li>
  );
}

function Accounts({ title, href, counts }: { title: string; href: string; counts: DashboardResponse["students"] | undefined }) {
  const rows = [
    { status: "active", tone: "ok" },
    { status: "invited", tone: "warn" },
    { status: "blocked", tone: "bad" },
  ] as const;
  return (
    <div className="accounts">
      <h3>{title}</h3>
      <SplitBar parts={rows.map((row) => ({ label: row.status, tone: row.tone, value: counts?.[row.status] ?? 0 }))} />
      <ul>
        {rows.map((row) => (
          <li key={row.status}>
            <Link href={`${href}?status=${row.status}`}>
              <span className={`dot split-${row.tone}`} />
              <span className="grow">{text.status[row.status]}</span>
              <strong>{show(counts?.[row.status])}</strong>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
