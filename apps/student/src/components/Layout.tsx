import { AppShell, type IconName } from "@lms/ui";
import type { ReactNode } from "react";
import { text } from "../lib/messages.js";
import { Link, useLocation } from "../lib/router.js";
import { useMe, useSession } from "../lib/session.js";

const t = text.nav;

export function Layout({ children }: { children: ReactNode }) {
  const me = useMe();
  const { logout } = useSession();
  const { path } = useLocation();
  const links: { href: string; label: string; icon: IconName }[] = [
    { href: "/", label: t.myCourses, icon: "book" },
    { href: "/catalog", label: t.catalog, icon: "search" },
    { href: "/payments", label: t.payments, icon: "wallet" },
    { href: "/account", label: t.account, icon: "user" },
  ];

  return (
    <AppShell
      brand={t.brand}
      menuLabel={t.menu}
      items={links.map((link) => ({ ...link, active: path === link.href }))}
      Link={Link}
      name={me.name}
      role={t.role}
      logoutLabel={t.logout}
      onLogout={() => void logout()}
    >
      {children}
    </AppShell>
  );
}
