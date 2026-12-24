import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "./Button.js";
import { Alert } from "./display.js";
import { Modal } from "./Modal.js";

/**
 * A form in a modal, with one main button and "cancel" (REQ-GLB-011). An error is
 * shown inside and the typed text stays; the app closes the modal when it worked.
 */
export function FormModal({
  title,
  closeLabel,
  cancelLabel,
  submitLabel,
  submitClassName = "primary",
  size,
  errorText,
  onSubmit,
  onClose,
  children,
}: {
  title: ReactNode;
  closeLabel: string;
  cancelLabel: string;
  submitLabel: string;
  submitClassName?: string;
  size?: "normal" | "wide";
  /** Turns what the promise of `onSubmit` was rejected with into a text for the screen. */
  errorText: (error: unknown) => string;
  /** Sends the form, or returns a text that says what is wrong with it. */
  onSubmit: (form: FormData) => Promise<void> | string;
  onClose: () => void;
  children?: ReactNode;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const result = onSubmit(new FormData(event.currentTarget));
    if (typeof result === "string") return setError(result);
    setError("");
    setBusy(true);
    result.catch((e: unknown) => setError(errorText(e))).finally(() => setBusy(false));
  };

  return (
    <Modal title={title} closeLabel={closeLabel} onClose={onClose} {...(size ? { size } : {})}>
      <form onSubmit={submit}>
        {children}
        <Alert>{error}</Alert>
        <div className="modal-actions">
          {/* Not "disabled": the browser would take the focus away, and an error needs it here. */}
          <Button type="submit" className={submitClassName} aria-disabled={busy}>{submitLabel}</Button>
          <Button onClick={onClose}>{cancelLabel}</Button>
        </div>
      </form>
    </Modal>
  );
}
