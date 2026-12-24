import { PAYMENT_TEXT_LIMITS, type PaymentMethodItem } from "@lms/shared";
import { Alert, Badge, Button, Card, Field, FormModal, Icon, IconButton, PageHeader, TextArea, useToast } from "@lms/ui";
import { useState } from "react";
import { errorText, paymentText as t, text } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

type Methods = { items: PaymentMethodItem[] };
const PATH = "/admin/payment-methods";

// REQ-ADM-044: where students send their money. Everyone in the portal can read
// this; only the Super Admin can change it (the API refuses others).
export function PaymentMethodsPage({ canEdit }: { canEdit: boolean }) {
  const { api } = useSession();
  const toast = useToast();
  const { data, error, setData } = useLoad(PATH, () => api.get<Methods>(PATH));
  /** The method in the form, "new", or nothing. */
  const [open, setOpen] = useState<PaymentMethodItem | "new" | null>(null);
  const [busy, setBusy] = useState(false);

  const show = (saved: Methods) => {
    setData(saved);
    toast.success(t.methodSaved);
  };
  const run = (change: Promise<Methods>) => {
    setBusy(true);
    toast.clear();
    change
      .then(show)
      .catch((e: unknown) => toast.error(errorText(e)))
      .finally(() => setBusy(false));
  };

  const items = data?.items ?? [];
  const save = (method: PaymentMethodItem | "new", form: FormData) => {
    const values = { name: String(form.get("name") ?? ""), instructions: String(form.get("instructions") ?? "") };
    const saving = method === "new" ? api.post<Methods>(PATH, values) : api.patch<Methods>(`${PATH}/${method.id}`, values);
    return saving.then((saved) => {
      show(saved);
      setOpen(null);
    });
  };
  const move = (index: number, step: -1 | 1) => {
    const ids = items.map((m) => m.id);
    const [moved] = ids.splice(index, 1);
    if (!moved) return;
    ids.splice(index + step, 0, moved);
    run(api.put<Methods>("/admin/payment-method-order", { methodIds: ids }));
  };
  return (
    <>
      <PageHeader
        title={t.methods}
        help={canEdit ? t.methodsHelp : t.methodsReadOnly}
        back={<Link href="/payments"><Icon name="back" size={16} />{t.back}</Link>}
        actions={canEdit ? <Button className="primary" icon="plus" onClick={() => setOpen("new")}>{t.addMethod}</Button> : null}
      />
      <Alert>{error}</Alert>
      {data ? (
        <Card flush>
          {items.length === 0 ? <p className="empty">{t.methodsEmpty}</p> : null}
          <ul className="method-list">
            {items.map((method, index) => (
              <li key={method.id}>
                <div className="method-head">
                  <strong>{method.name}</strong>
                  <Badge tone={method.active ? "ok" : "neutral"}>{method.active ? t.active : t.off}</Badge>
                  <span className="grow" />
                  {canEdit ? (
                    <>
                      <IconButton icon="up" label={t.moveUp(method.name)} disabled={busy || index === 0} onClick={() => move(index, -1)} />
                      <IconButton icon="down" label={t.moveDown(method.name)} disabled={busy || index === items.length - 1} onClick={() => move(index, 1)} />
                      <Button aria-label={t.editOf(method.name)} disabled={busy} onClick={() => setOpen(method)}>{t.editMethod}</Button>
                      <Button disabled={busy} onClick={() => run(api.patch<Methods>(`${PATH}/${method.id}`, { active: !method.active }))}>
                        {method.active ? t.switchOff : t.switchOn}
                      </Button>
                    </>
                  ) : null}
                </div>
                <p className="plain">{method.instructions}</p>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
      {open ? (
        <MethodForm method={open === "new" ? null : open} onSave={(form) => save(open, form)} onClose={() => setOpen(null)} />
      ) : null}
    </>
  );
}

function MethodForm({ method, onSave, onClose }: { method: PaymentMethodItem | null; onSave: (form: FormData) => Promise<void>; onClose: () => void }) {
  return (
    <FormModal
      title={method ? t.editOf(method.name) : t.addMethod}
      closeLabel={text.common.close}
      cancelLabel={t.cancel}
      submitLabel={t.saveMethod}
      errorText={errorText}
      onSubmit={onSave}
      onClose={onClose}
    >
      <Field label={t.methodName} hint={t.methodNameHint} name="name" required maxLength={PAYMENT_TEXT_LIMITS.methodName} defaultValue={method?.name} />
      <TextArea label={t.instructions} hint={t.instructionsHint} name="instructions" required maxLength={PAYMENT_TEXT_LIMITS.instructions} defaultValue={method?.instructions} />
    </FormModal>
  );
}
