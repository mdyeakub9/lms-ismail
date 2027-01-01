import { AuthLayout as Frame } from "@lms/ui";
import type { ReactNode } from "react";

/** Frame of every page shown before the login (REQ-STU-010). */
export function AuthLayout({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <Frame title={title} subtitle={subtitle}>
      {children}
    </Frame>
  );
}
