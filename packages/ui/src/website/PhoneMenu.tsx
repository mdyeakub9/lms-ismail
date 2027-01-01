"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { Icon } from "./art.tsx";
import { websiteLabels as t } from "./labels.ts";

/** The menu button on phones (REQ-LND-020). It opens without scripts; they only close it again. */
export function PhoneMenu({ children }: { children: ReactNode }) {
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const box = menu.current;
    const page = box?.ownerDocument;
    if (!box || !page) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !box.open) return;
      box.open = false;
      box.querySelector("summary")?.focus();
    };
    // A click on a link of the menu, or anywhere outside it.
    const onClick = (event: MouseEvent) => {
      const target = event.target as Element;
      if (!box.contains(target) || target.closest("a")) box.open = false;
    };
    page.addEventListener("keydown", onKey);
    page.addEventListener("click", onClick);
    return () => {
      page.removeEventListener("keydown", onKey);
      page.removeEventListener("click", onClick);
    };
  }, []);
  return (
    <details className="phone-menu" ref={menu}>
      <summary className="btn btn-quiet" aria-label={t.menu}><Icon name="menu" /><Icon name="close" /></summary>
      <div className="phone-menu-list">{children}</div>
    </details>
  );
}
