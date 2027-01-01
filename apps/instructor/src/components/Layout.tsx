import { AppShell } from "@lms/ui";
import type { ReactNode } from "react";
import { text } from "../lib/messages.js";
import { Link, useLocation } from "../lib/router.js";
import { useMe, useSession } from "../lib/session.js";

export function Layout({ children }: { children: ReactNode }) {
  const me = useMe();
  const { logout } = useSession();
  const { path, query } = useLocation();

  return (
    <AppShell
      path={`${path}?${query.get("page") ?? ""}`}
     
      menuLabel={text.nav.menu}
      items={[
        { href: "/", label: text.nav.courses, icon: "book", active: path === "/" || path.startsWith("/courses/") },
        { href: "/account", label: text.nav.settings, icon: "settings", active: path === "/account" },
      ]}
      Link={Link}
      name={me.name}
      role={text.nav.role}
      logoutLabel={text.nav.logout}
      onLogout={() => void logout()}
    >
      {children}
    </AppShell>
  );
}
