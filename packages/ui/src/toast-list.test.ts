import { describe, expect, it } from "vitest";
import { addToast, type ToastItem } from "./toast-list.js";

const toast = (id: number, kind: ToastItem["kind"], text = `t${id}`): ToastItem => ({ id, kind, text });
const ids = (list: ToastItem[]) => list.map((t) => t.id);

describe("toasts (REQ-GLB-011)", () => {
  it("removes an old error when the next result comes", () => {
    expect(ids(addToast([toast(1, "error")], toast(2, "success")))).toEqual([2]);
    expect(ids(addToast([toast(1, "error")], toast(2, "error")))).toEqual([2]);
  });

  it("does not show the same text twice", () => {
    expect(ids(addToast([toast(1, "success", "Saved")], toast(2, "success", "Saved")))).toEqual([2]);
  });

  it("keeps the newest three", () => {
    const list = [1, 2, 3, 4].reduce<ToastItem[]>((all, id) => addToast(all, toast(id, "success")), []);
    expect(ids(list)).toEqual([2, 3, 4]);
  });
});
