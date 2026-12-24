import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { IconButton } from "./Button.js";
import { ModalToasts } from "./Toast.js";

const FIRST_CONTROL = ".modal-body :is(input:not([type=hidden]), select, textarea, button):not(:disabled)";

/**
 * A window over the page for one action (REQ-GLB-011). Render it to open it and
 * stop rendering it to close it. The browser's own dialog keeps the focus inside
 * and the page behind out of reach.
 *
 * `onClose` is only a request (close button or Esc): the app may ask something
 * first, for example about unsaved changes.
 */
export function Modal({
  title,
  closeLabel,
  onClose,
  size = "normal",
  actions,
  children,
}: {
  title: ReactNode;
  closeLabel: string;
  onClose: () => void;
  /** "full" covers the screen; its body has no padding and no scrolling of its own. */
  size?: "normal" | "wide" | "full";
  /** Buttons in the header, beside the close button. */
  actions?: ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const opener = document.activeElement;
    dialog.showModal();
    dialog.querySelector<HTMLElement>(FIRST_CONTROL)?.focus();
    return () => {
      dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className={`modal modal-${size}`}
      aria-labelledby={titleId}
      onCancel={(event) => {
        // A file input inside also sends "cancel".
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        onClose();
      }}
      onClose={(event) => {
        // Browsers close a dialog on a repeated Esc without asking. The app decides, so open it again.
        const dialog = event.currentTarget;
        if (event.target !== dialog || dialog.open || !dialog.isConnected) return;
        dialog.showModal();
        onClose();
      }}
    >
      <header className="modal-head">
        <h2 id={titleId}>{title}</h2>
        {actions ? <div className="modal-head-actions">{actions}</div> : null}
        <IconButton icon="close" label={closeLabel} onClick={onClose} />
      </header>
      <div className="modal-body">{children}</div>
      <ModalToasts />
    </dialog>
  );
}
