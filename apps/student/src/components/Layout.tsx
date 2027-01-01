import { AppShell, type IconName } from "@lms/ui";
import type { ReactNode } from "react";
import { text } from "../lib/messages.js";
import { Link, useLocation } from "../lib/router.js";
import { useMe, useSession } from "../lib/session.js";

const t = text.nav;

export function Layout({ children }: { children: ReactNode }) {
  const me = useMe();
  const { logout } = useSession();
  const { path, query } = useLocation();
  const links: { href: string; label: string; short: string; icon: IconName }[] = [
    { href: "/", label: t.myCourses, short: t.tabHome, icon: "book" },
    { href: "/catalog", label: t.catalog, short: t.tabCatalog, icon: "search" },
    { href: "/payments", label: t.payments, short: t.tabPayments, icon: "wallet" },
    { href: "/account", label: t.settings, short: t.settings, icon: "settings" },
  ];

  return (
    <AppShell
      path={`${path}?${query.get("page") ?? ""}`}
      menuLabel={t.menu}
      items={links.map((link) => ({ ...link, active: path === link.href }))}
      Link={Link}
      name={me.name}
      role={t.role}
      logoutLabel={t.logout}
      onLogout={() => void logout()}
      tabBar
    >
      {children}
    </AppShell>
  );
}
