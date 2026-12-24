export type ToastKind = "success" | "error";
export interface ToastItem {
  id: number;
  kind: ToastKind;
  text: string;
}

const MAX_TOASTS = 3;

/**
 * The toasts to show after a new result (REQ-GLB-011). An older error is out of
 * date once there is a newer result, and the same text is never shown twice.
 */
export function addToast(list: readonly ToastItem[], next: ToastItem): ToastItem[] {
  return [...list.filter((toast) => toast.kind !== "error" && toast.text !== next.text), next].slice(-MAX_TOASTS);
}
