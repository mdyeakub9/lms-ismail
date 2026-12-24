import {
  moneyInputValue,
  parseMoney,
  PAYMENT_TEXT_LIMITS,
  type AdminPayment,
  type CourseListItem,
  type CoursePrice,
  type ManagedUser,
  type Page,
  type PaymentMethodItem,
} from "@lms/shared";
import { Alert, Button, Card, Field, Icon, PageHeader } from "@lms/ui";
import { useId, useState, type FormEvent } from "react";
import { Picker, type PickerItem } from "../components/Picker.js";
import { errorText, paymentText as t } from "../lib/messages.js";
import { Link, navigate } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

const RESULTS = "8";

// REQ-ADM-043: a payment received outside the portal, confirmed at once.
export function RecordPaymentPage() {
  const { api } = useSession();
  const methodId = useId();
  const { data: methods, error } = useLoad("methods", () => api.get<{ items: PaymentMethodItem[] }>("/admin/payment-methods"));
  const [student, setStudent] = useState<PickerItem | null>(null);
  const [course, setCourse] = useState<PickerItem | null>(null);
  const [price, setPrice] = useState<CoursePrice | null>(null);
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);

  const findStudents = async (q: string) => {
    const params = new URLSearchParams({ role: "STUDENT", pageSize: RESULTS, ...(q ? { q } : {}) });
    const found = await api.get<Page<ManagedUser>>(`/admin/users?${params.toString()}`);
    return found.items.map((u) => ({ id: u.id, label: u.name, detail: u.email }));
  };
  const findCourses = async (q: string) => {
    const params = new URLSearchParams({ status: "PUBLISHED", pageSize: RESULTS, ...(q ? { q } : {}) });
    const found = await api.get<Page<CourseListItem>>(`/admin/courses?${params.toString()}`);
    return found.items.map((c) => ({ id: c.id, label: c.title, ...(c.instructor ? { detail: c.instructor.name } : {}) }));
  };
  const chooseCourse = (item: PickerItem | null) => {
    setCourse(item);
    setPrice(null);
    if (!item) return;
    api
      .get<CoursePrice>(`/admin/courses/${encodeURIComponent(item.id)}/price`)
      .then(setPrice)
      .catch((e: unknown) => setActionError(errorText(e)));
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setActionError("");
    if (!student || !course || !price) return setActionError(t.chooseBoth);
    const form = new FormData(event.currentTarget);
    const amountMinor = parseMoney(String(form.get("amount") ?? ""), price.currency);
    if (!amountMinor) return setActionError(t.amountInvalid);
    const transactionId = String(form.get("transactionId") ?? "").trim();
    setBusy(true);
    api
      .post<AdminPayment>("/admin/payments", {
        studentId: student.id,
        courseId: course.id,
        methodId: String(form.get("methodId") ?? ""),
        amountMinor,
        ...(transactionId ? { transactionId } : {}),
      })
      .then((payment) => navigate(`/payments/${payment.id}`))
      .catch((e: unknown) => {
        setActionError(errorText(e));
        setBusy(false);
      });
  };

  const active = methods?.items.filter((m) => m.active) ?? [];
  return (
    <>
      <PageHeader title={t.record} help={t.recordHelp} back={<Link href="/payments"><Icon name="back" size={16} />{t.back}</Link>} />
      <Alert>{error}</Alert>
      {methods && active.length === 0 ? <Alert kind="info">{t.noMethods}</Alert> : null}
      {active.length > 0 ? (
        <div className="form-wide">
          <Card>
            <form onSubmit={onSubmit}>
              <Picker label={t.student} placeholder={t.findStudent} value={student} search={findStudents} onChange={setStudent} />
              <Picker label={t.course} placeholder={t.findCourse} value={course} search={findCourses} onChange={chooseCourse} />
              {price ? (
                <Field
                  key={course?.id}
                  label={t.amount(price.currency)}
                  hint={t.amountHint}
                  name="amount"
                  inputMode="decimal"
                  autoComplete="off"
                  maxLength={16}
                  required
                  defaultValue={price.priceMinor ? moneyInputValue(price.priceMinor, price.currency) : ""}
                />
              ) : null}
              <div className="field">
                <label htmlFor={methodId}>{t.method}</label>
                <select id={methodId} name="methodId">
                  {active.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              </div>
              <Field
                label={t.optionalTransactionId}
                name="transactionId"
                autoComplete="off"
                minLength={PAYMENT_TEXT_LIMITS.transactionId.min}
                maxLength={PAYMENT_TEXT_LIMITS.transactionId.max}
              />
              <div className="messages"><Alert>{actionError}</Alert></div>
              <Button type="submit" className="primary" disabled={busy}>{t.save}</Button>
            </form>
          </Card>
        </div>
      ) : null}
    </>
  );
}
