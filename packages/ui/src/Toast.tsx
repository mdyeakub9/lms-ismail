import { createContext, useContext, useEffect, useId, useLayoutEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import { IconButton } from "./Button.js";
import { Icon } from "./Icon.js";
import { addToast, type ToastItem, type ToastKind } from "./toast-list.js";

const SUCCESS_MS = 6000;

export interface Toaster {
  success: (text: string) => void;
  error: (text: string) => void;
  /** Takes an old error away; call it when a new try starts. */
  clear: () => void;
}

const ToastContext = createContext<Toaster | null>(null);

/** Where the toasts are shown: in the page, or in the modal that lies on top. */
interface Region {
  toasts: ToastItem[];
  modals: readonly string[];
  closeLabel: string;
  remove: (id: number) => void;
  modalOpened: (id: string) => () => void;
}
const RegionContext = createContext<Region | null>(null);
const NONE: ToastItem[] = [];

/** Shows the result of an action in the corner of the screen. The texts come from the app. */
export function useToast(): Toaster {
  const toaster = useContext(ToastContext);
  if (!toaster) throw new Error("useToast needs a ToastProvider");
  return toaster;
}

type Change = { kind: ToastKind; text: string } | { remove: number } | { clear: ToastKind };

function reduce(state: { toasts: ToastItem[]; added: number }, change: Change) {
  if ("remove" in change) return { ...state, toasts: state.toasts.filter((toast) => toast.id !== change.remove) };
  if ("clear" in change) return { ...state, toasts: state.toasts.filter((toast) => toast.kind !== change.clear) };
  const id = state.added + 1;
  return { toasts: addToast(state.toasts, { id, kind: change.kind, text: change.text }), added: id };
}

/** Put it around the app once (REQ-GLB-011). */
export function ToastProvider({ closeLabel, children }: { closeLabel: string; children: ReactNode }) {
  const [{ toasts }, dispatch] = useReducer(reduce, { toasts: NONE, added: 0 });
  const [modals, setModals] = useState<readonly string[]>([]);
  const toaster = useMemo<Toaster>(
    () => ({
      success: (text) => dispatch({ kind: "success", text }),
      error: (text) => dispatch({ kind: "error", text }),
      clear: () => dispatch({ clear: "error" }),
    }),
    [],
  );
  const region = useMemo<Region>(
    () => ({
      toasts,
      modals,
      closeLabel,
      remove: (id) => dispatch({ remove: id }),
      modalOpened: (id) => {
        // A new action starts: the good news about the last one must not cover its buttons.
        dispatch({ clear: "success" });
        setModals((list) => [...list, id]);
        return () => setModals((list) => list.filter((item) => item !== id));
      },
    }),
    [toasts, modals, closeLabel],
  );

  return (
    <ToastContext.Provider value={toaster}>
      <RegionContext.Provider value={region}>
        {children}
        <ToastList region={region} shown={modals.length === 0} />
      </RegionContext.Provider>
    </ToastContext.Provider>
  );
}

/**
 * The toasts inside an open modal. The browser blocks everything outside it, for
 * the mouse and for screen readers, so the modal on top has to hold them.
 */
export function ModalToasts() {
  const region = useContext(RegionContext);
  const id = useId();
  const modalOpened = useRef(region?.modalOpened);
  useLayoutEffect(() => modalOpened.current?.(id), [id]);
  return region ? <ToastList region={region} shown={region.modals.at(-1) === id} /> : null;
}

// The list is there before its first toast, so that screen readers notice the toast.
function ToastList({ region, shown }: { region: Region; shown: boolean }) {
  return (
    <div className="toasts" role="status" aria-atomic="false">
      {(shown ? region.toasts : NONE).map((toast) => (
        <Toast key={toast.id} toast={toast} closeLabel={region.closeLabel} onClose={() => region.remove(toast.id)} />
      ))}
    </div>
  );
}

function Toast({ toast, closeLabel, onClose }: { toast: ToastItem; closeLabel: string; onClose: () => void }) {
  const [held, setHeld] = useState(false);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    if (held || toast.kind === "error") return;
    const timer = setTimeout(() => close.current(), SUCCESS_MS);
    return () => clearTimeout(timer);
  }, [held, toast.kind]);

  return (
    <div
      className={`toast toast-${toast.kind}`}
      role={toast.kind === "error" ? "alert" : undefined}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <Icon name={toast.kind === "error" ? "warn" : "check"} />
      <p>{toast.text}</p>
      <IconButton icon="close" label={closeLabel} onClick={onClose} />
    </div>
  );
}
