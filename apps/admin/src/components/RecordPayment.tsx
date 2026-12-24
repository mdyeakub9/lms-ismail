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
import { Alert, Field, FormModal, Modal, useToast } from "@lms/ui";
import { useId, useState } from "react";
import { Picker, type PickerItem } from "./Picker.js";
import { errorText, paymentText as t, text } from "../lib/messages.js";
import { navigate } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

const RESULTS = "8";

// REQ-ADM-043: a payment received outside the portal, confirmed at once.
export function RecordPayment({ onClose }: { onClose: () => void }) {
  const { api } = useSession();
  const toast = useToast();
  const methodId = useId();
  const { data: methods, error } = useLoad("methods", () => api.get<{ items: PaymentMethodItem[] }>("/admin/payment-methods"));
  const [student, setStudent] = useState<PickerItem | null>(null);
  const [course, setCourse] = useState<PickerItem | null>(null);
  const [price, setPrice] = useState<CoursePrice | null>(null);
  const [priceError, setPriceError] = useState("");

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
    setPriceError("");
    if (!item) return;
    api
      .get<CoursePrice>(`/admin/courses/${encodeURIComponent(item.id)}/price`)
      .then(setPrice)
      .catch((e: unknown) => setPriceError(errorText(e)));
  };

  const onSubmit = (form: FormData) => {
    if (!student || !course || !price) return t.chooseBoth;
    const amountMinor = parseMoney(String(form.get("amount") ?? ""), price.currency);
    if (!amountMinor) return t.amountInvalid;
    const transactionId = String(form.get("transactionId") ?? "").trim();
    return api
      .post<AdminPayment>("/admin/payments", {
        studentId: student.id,
        courseId: course.id,
        methodId: String(form.get("methodId") ?? ""),
        amountMinor,
        ...(transactionId ? { transactionId } : {}),
      })
      .then((payment) => {
        toast.success(t.recorded);
        navigate(`/payments/${payment.id}`);
      });
  };

  if (!methods && !error) return null;
  const active = methods?.items.filter((m) => m.active) ?? [];
  if (active.length === 0) {
    return (
      <Modal title={t.record} closeLabel={text.common.close} onClose={onClose}>
        {error ? <Alert>{error}</Alert> : <Alert kind="info">{t.noMethods}</Alert>}
      </Modal>
    );
  }
  return (
    <FormModal
      title={t.record}
      closeLabel={text.common.close}
      cancelLabel={t.cancel}
      submitLabel={t.save}
      errorText={errorText}
      onSubmit={onSubmit}
      onClose={onClose}
    >
      <p className="muted">{t.recordHelp}</p>
      <Picker label={t.student} placeholder={t.findStudent} value={student} search={findStudents} onChange={setStudent} />
      <Picker label={t.course} placeholder={t.findCourse} value={course} search={findCourses} onChange={chooseCourse} />
      <Alert>{priceError}</Alert>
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
    </FormModal>
  );
}
