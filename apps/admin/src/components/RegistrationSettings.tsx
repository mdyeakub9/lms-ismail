import {
  formatMoney,
  moneyInputValue,
  parseMoney,
  REGISTRATION_DESCRIPTION_MAX,
  type RegistrationServiceSettings,
} from "@lms/shared";
import { Alert, Badge, Button, Card, Field, FormModal, TextArea, useToast } from "@lms/ui";
import { useState } from "react";
import { errorText, paymentText, registrationText as t, text } from "../lib/messages.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

const PATH = "/admin/registration-service";

/** Price, description and open or closed of the Dakhil registration (REQ-ADM-080). */
export function RegistrationSettings() {
  const { api } = useSession();
  const toast = useToast();
  const { data: service, error, setData } = useLoad(PATH, () => api.get<RegistrationServiceSettings>(PATH));
  const [editing, setEditing] = useState(false);

  if (error) return <Alert>{error}</Alert>;
  if (!service) return null;
  const { priceMinor, currency, description, open } = service;

  const onSubmit = (form: FormData) => {
    const typed = String(form.get("price") ?? "").trim();
    const next = typed === "" ? null : parseMoney(typed, currency);
    if (typed !== "" && next === null) return paymentText.amountInvalid;
    const values = { priceMinor: next, description: String(form.get("description") ?? ""), open: form.get("open") === "on" };
    return api.put<RegistrationServiceSettings>(PATH, values).then((saved) => {
      setData(saved);
      setEditing(false);
      toast.success(t.saved);
    });
  };

  return (
    <Card title={t.service} actions={<Button icon="edit" onClick={() => setEditing(true)}>{t.edit}</Button>}>
      <p className="price-now">{priceMinor ? formatMoney(priceMinor, currency) : paymentText.priceNotSet}</p>
      <p><Badge tone={open ? "ok" : "neutral"}>{open ? t.open : t.closed}</Badge></p>
      {open && !priceMinor ? <Alert kind="info">{t.needsPrice}</Alert> : null}
      <p className="plain">{description || t.noDescription}</p>
      {editing ? (
        <FormModal
          title={t.edit}
          closeLabel={text.common.close}
          cancelLabel={paymentText.cancel}
          submitLabel={t.save}
          errorText={errorText}
          onSubmit={onSubmit}
          onClose={() => setEditing(false)}
        >
          <Field
            label={paymentText.amount(currency)}
            hint={t.priceHint}
            name="price"
            inputMode="decimal"
            autoComplete="off"
            maxLength={16}
            defaultValue={priceMinor === null ? "" : moneyInputValue(priceMinor, currency)}
          />
          <TextArea label={t.description} hint={t.descriptionHint} name="description" rows={5} maxLength={REGISTRATION_DESCRIPTION_MAX} defaultValue={description} />
          <label className="check"><input type="checkbox" name="open" defaultChecked={open} /> {t.openLabel}</label>
          <p className="muted">{paymentText.priceHelp}</p>
        </FormModal>
      ) : null}
    </Card>
  );
}
