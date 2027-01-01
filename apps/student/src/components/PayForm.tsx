import { formatMoney, PAYMENT_TEXT_LIMITS, type PaymentMethodForStudent, type StudentPayment } from "@lms/shared";
import { Alert, Button, Card, Field, useToast } from "@lms/ui";
import { useState, type FormEvent, type ReactNode } from "react";
import { errorText, text } from "../lib/messages.js";
import { useSession } from "../lib/session.js";

const t = text.pay;

export interface PayPart {
  label: string;
  priceMinor: number;
}

/**
 * Sends one payment for everything in `parts` (REQ-STU-040, 080). The API
 * decides the amount; the total shown here is only sent along to be compared.
 */
export function PayForm({ parts, currency, methods, buying, children, onSent }: {
  parts: readonly PayPart[];
  currency: string;
  methods: readonly PaymentMethodForStudent[];
  /** What is bought, as the API expects it. */
  buying: { courseId?: string; registration: boolean };
  /** Shown above the total, e.g. the choice to add the registration. */
  children?: ReactNode;
  /** Called after every try, so the page can load the new state. */
  onSent: () => void;
}) {
  const { api } = useSession();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const totalMinor = parts.reduce((sum, part) => sum + part.priceMinor, 0);
  const total = formatMoney(totalMinor, currency);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    toast.clear();
    api
      .post<StudentPayment>("/student/payments", {
        ...buying,
        methodId: String(form.get("methodId") ?? ""),
        transactionId: String(form.get("transactionId") ?? "").trim(),
        seenPriceMinor: totalMinor,
        seenCurrency: currency,
      })
      .then(() => toast.success(t.sentToast))
      .catch((e: unknown) => toast.error(errorText(e)))
      .finally(() => {
        onSent();
        setBusy(false);
      });
  };

  if (methods.length === 0) return <Alert kind="info">{t.noMethods}</Alert>;
  return (
    <form className="pay" onSubmit={onSubmit}>
      <Card title={t.buying}>
        {children}
        <dl className="pay-parts">
          {parts.map((part) => (
            <div key={part.label}><dt>{part.label}</dt><dd>{formatMoney(part.priceMinor, currency)}</dd></div>
          ))}
          <div className="total"><dt>{t.total}</dt><dd>{total}</dd></div>
        </dl>
      </Card>
      <Card title={t.how}>
        <p>{t.howHelp(total)}</p>
        <fieldset className="pay-methods">
          <legend className="sr-only">{t.method}</legend>
          {methods.map((method, index) => (
            <label key={method.id}>
              <input type="radio" name="methodId" value={method.id} defaultChecked={index === 0} required />
              <span className="grow">
                <strong>{method.name}</strong>
                <span className="plain">{method.instructions}</span>
              </span>
            </label>
          ))}
        </fieldset>
      </Card>
      <Card title={t.then}>
        <Field
          label={t.transactionId}
          hint={t.transactionIdHint}
          name="transactionId"
          required
          autoComplete="off"
          minLength={PAYMENT_TEXT_LIMITS.transactionId.min}
          maxLength={PAYMENT_TEXT_LIMITS.transactionId.max}
        />
        <p className="muted">{t.never}</p>
        <Button type="submit" className="primary" disabled={busy}>{t.submit}</Button>
      </Card>
    </form>
  );
}
