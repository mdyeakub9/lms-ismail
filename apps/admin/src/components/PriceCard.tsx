import { formatMoney, moneyInputValue, parseMoney, type CoursePrice } from "@lms/shared";
import { Alert, Button, Card, Field } from "@lms/ui";
import { useState, type FormEvent } from "react";
import { errorText, paymentText as t } from "../lib/messages.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

/** Shows and changes the price of one course (REQ-ADM-040). */
export function PriceCard({ courseId }: { courseId: string }) {
  const { api } = useSession();
  const path = `/admin/courses/${encodeURIComponent(courseId)}/price`;
  const { data: price, error, setData } = useLoad(path, () => api.get<CoursePrice>(path));
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);

  if (error) return <Card title={t.price}><Alert>{error}</Alert></Card>;
  if (!price) return null;
  const { priceMinor, currency } = price;

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const typed = String(new FormData(event.currentTarget).get("price") ?? "").trim();
    const next = typed === "" ? null : parseMoney(typed, currency);
    setActionError("");
    if (typed !== "" && next === null) return setActionError(t.amountInvalid);
    setBusy(true);
    api
      .put<CoursePrice>(path, { priceMinor: next })
      .then((saved) => {
        setData(saved);
        setEditing(false);
        setMessage(t.priceSaved);
      })
      .catch((e: unknown) => setActionError(errorText(e)))
      .finally(() => setBusy(false));
  };

  return (
    <Card title={t.price}>
      {editing ? (
        <form onSubmit={onSubmit}>
          <div className="messages"><Alert>{actionError}</Alert></div>
          <Field
            label={t.amount(currency)}
            hint={t.priceInputHint}
            name="price"
            inputMode="decimal"
            autoComplete="off"
            maxLength={16}
            defaultValue={priceMinor === null ? "" : moneyInputValue(priceMinor, currency)}
            autoFocus
          />
          <p className="muted">{t.priceHelp}</p>
          <div className="actions">
            <Button type="submit" className="primary" disabled={busy}>{t.priceSave}</Button>
            <Button onClick={() => setEditing(false)}>{t.cancel}</Button>
          </div>
        </form>
      ) : (
        <>
          <div className="messages"><Alert kind="success">{message}</Alert></div>
          <p className="price-now">
            {priceMinor === null ? t.priceNotSet : priceMinor === 0 ? t.priceFree : formatMoney(priceMinor, currency)}
          </p>
          <p className="muted">{priceMinor === null ? t.priceNotSetHelp : t.priceHelp}</p>
          <Button
            icon="edit"
            onClick={() => {
              setMessage("");
              setActionError("");
              setEditing(true);
            }}
          >
            {t.priceEdit}
          </Button>
        </>
      )}
    </Card>
  );
}
