import { AuthLayout as Frame } from "@lms/ui";
import type { ReactNode } from "react";
import { text } from "../lib/messages.js";

/** Frame of every page shown before the login (REQ-STU-010). */
export function AuthLayout({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <Frame brand={text.nav.brand} title={title}>
      {subtitle ? <p className="muted">{subtitle}</p> : null}
      {children}
    </Frame>
  );
}
