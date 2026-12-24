import { formatMoney, moneyInputValue, parseMoney, type CoursePrice } from "@lms/shared";
import { Alert, Button, Card, Field, FormModal, useToast } from "@lms/ui";
import { useState } from "react";
import { errorText, paymentText as t, text } from "../lib/messages.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

/** Shows and changes the price of one course (REQ-ADM-040). */
export function PriceCard({ courseId }: { courseId: string }) {
  const { api } = useSession();
  const toast = useToast();
  const path = `/admin/courses/${encodeURIComponent(courseId)}/price`;
  const { data: price, error, setData } = useLoad(path, () => api.get<CoursePrice>(path));
  const [editing, setEditing] = useState(false);

  if (error) return <Card title={t.price}><Alert>{error}</Alert></Card>;
  if (!price) return null;
  const { priceMinor, currency } = price;

  const onSubmit = (form: FormData) => {
    const typed = String(form.get("price") ?? "").trim();
    const next = typed === "" ? null : parseMoney(typed, currency);
    if (typed !== "" && next === null) return t.amountInvalid;
    return api.put<CoursePrice>(path, { priceMinor: next }).then((saved) => {
      setData(saved);
      setEditing(false);
      toast.success(t.priceSaved);
    });
  };

  return (
    <Card title={t.price}>
      <p className="price-now">
        {priceMinor === null ? t.priceNotSet : priceMinor === 0 ? t.priceFree : formatMoney(priceMinor, currency)}
      </p>
      <p className="muted">{priceMinor === null ? t.priceNotSetHelp : t.priceHelp}</p>
      <Button icon="edit" onClick={() => setEditing(true)}>{t.priceEdit}</Button>
      {editing ? (
        <FormModal
          title={t.priceEdit}
          closeLabel={text.common.close}
          cancelLabel={t.cancel}
          submitLabel={t.priceSave}
          errorText={errorText}
          onSubmit={onSubmit}
          onClose={() => setEditing(false)}
        >
          <Field
            label={t.amount(currency)}
            hint={t.priceInputHint}
            name="price"
            inputMode="decimal"
            autoComplete="off"
            maxLength={16}
            defaultValue={priceMinor === null ? "" : moneyInputValue(priceMinor, currency)}
          />
          <p className="muted">{t.priceHelp}</p>
        </FormModal>
      ) : null}
    </Card>
  );
}
