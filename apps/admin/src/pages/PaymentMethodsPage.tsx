import { PAYMENT_TEXT_LIMITS, type PaymentMethodItem } from "@lms/shared";
import { Alert, Badge, Button, Card, Field, Icon, IconButton, PageHeader, TextArea } from "@lms/ui";
import { useState, type FormEvent } from "react";
import { errorText, paymentText as t } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

type Methods = { items: PaymentMethodItem[] };
const PATH = "/admin/payment-methods";

// REQ-ADM-044: where students send their money. Everyone in the portal can read
// this; only the Super Admin can change it (the API refuses others).
export function PaymentMethodsPage({ canEdit }: { canEdit: boolean }) {
  const { api } = useSession();
  const { data, error, setData } = useLoad(PATH, () => api.get<Methods>(PATH));
  /** The method in the form: an ID, "new", or nothing. */
  const [open, setOpen] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);

  const run = (change: Promise<Methods>) => {
    setBusy(true);
    setMessage("");
    setActionError("");
    change
      .then((saved) => {
        setData(saved);
        setOpen(null);
        setMessage(t.methodSaved);
      })
      .catch((e: unknown) => setActionError(errorText(e)))
      .finally(() => setBusy(false));
  };

  const items = data?.items ?? [];
  const save = (values: { name: string; instructions: string }) =>
    run(open === "new" ? api.post<Methods>(PATH, values) : api.patch<Methods>(`${PATH}/${open ?? ""}`, values));
  const move = (index: number, step: -1 | 1) => {
    const ids = items.map((m) => m.id);
    const [moved] = ids.splice(index, 1);
    if (!moved) return;
    ids.splice(index + step, 0, moved);
    run(api.put<Methods>("/admin/payment-method-order", { methodIds: ids }));
  };
  const show = (id: string | null) => {
    setMessage("");
    setActionError("");
    setOpen(id);
  };

  return (
    <>
      <PageHeader
        title={t.methods}
        help={canEdit ? t.methodsHelp : t.methodsReadOnly}
        back={<Link href="/payments"><Icon name="back" size={16} />{t.back}</Link>}
        actions={canEdit && open !== "new" ? <Button className="primary" icon="plus" onClick={() => show("new")}>{t.addMethod}</Button> : null}
      />
      <Alert>{error}</Alert>
      <Alert kind="success">{message}</Alert>
      <Alert>{actionError}</Alert>
      {open === "new" ? (
        <Card title={t.addMethod}><MethodForm busy={busy} onSave={save} onCancel={() => show(null)} /></Card>
      ) : null}
      {data ? (
        <Card flush>
          {items.length === 0 ? <p className="empty">{t.methodsEmpty}</p> : null}
          <ul className="method-list">
            {items.map((method, index) =>
              open === method.id ? (
                <li key={method.id}><MethodForm method={method} busy={busy} onSave={save} onCancel={() => show(null)} /></li>
              ) : (
                <li key={method.id}>
                  <div className="method-head">
                    <strong>{method.name}</strong>
                    <Badge tone={method.active ? "ok" : "neutral"}>{method.active ? t.active : t.off}</Badge>
                    <span className="grow" />
                    {canEdit ? (
                      <>
                        <IconButton icon="up" label={t.moveUp(method.name)} disabled={busy || index === 0} onClick={() => move(index, -1)} />
                        <IconButton icon="down" label={t.moveDown(method.name)} disabled={busy || index === items.length - 1} onClick={() => move(index, 1)} />
                        <Button aria-label={t.editOf(method.name)} disabled={busy} onClick={() => show(method.id)}>{t.editMethod}</Button>
                        <Button disabled={busy} onClick={() => run(api.patch<Methods>(`${PATH}/${method.id}`, { active: !method.active }))}>
                          {method.active ? t.switchOff : t.switchOn}
                        </Button>
                      </>
                    ) : null}
                  </div>
                  <p className="plain">{method.instructions}</p>
                </li>
              ),
            )}
          </ul>
        </Card>
      ) : null}
    </>
  );
}

function MethodForm({
  method,
  busy,
  onSave,
  onCancel,
}: {
  method?: PaymentMethodItem;
  busy: boolean;
  onSave: (values: { name: string; instructions: string }) => void;
  onCancel: () => void;
}) {
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    onSave({ name: String(form.get("name") ?? ""), instructions: String(form.get("instructions") ?? "") });
  };
  return (
    <form onSubmit={onSubmit} className="form-wide">
      <Field label={t.methodName} hint={t.methodNameHint} name="name" required maxLength={PAYMENT_TEXT_LIMITS.methodName} defaultValue={method?.name} autoFocus />
      <TextArea label={t.instructions} hint={t.instructionsHint} name="instructions" required maxLength={PAYMENT_TEXT_LIMITS.instructions} defaultValue={method?.instructions} />
      <div className="actions">
        <Button type="submit" className="primary" disabled={busy}>{t.saveMethod}</Button>
        <Button onClick={onCancel}>{t.cancel}</Button>
      </div>
    </form>
  );
}
