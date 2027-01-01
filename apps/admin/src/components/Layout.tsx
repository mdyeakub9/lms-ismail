import { AppShell, type NavItem } from "@lms/ui";
import type { ReactNode } from "react";
import { courseText, noticeText, paymentText, registrationText, text, websiteText } from "../lib/messages.js";
import { Link, useLocation } from "../lib/router.js";
import { useMe, useSession } from "../lib/session.js";

const t = text.nav;

export function Layout({ children }: { children: ReactNode }) {
  const me = useMe();
  const { logout } = useSession();
  const { path, query } = useLocation();
  const superAdmin = me.role === "SUPER_ADMIN";
  const under = (href: string) => path === href || path.startsWith(`${href}/`);
  // Everything that is set up once and seldom changed is one menu item with a row of pages (REQ-ADM-027).
  const tabs: readonly NavItem[] = [
    { href: "/account", label: t.account, icon: "user" as const },
    { href: "/website", label: websiteText.nav, icon: "globe" as const },
    { href: "/notices", label: noticeText.nav, icon: "bell" as const },
    { href: "/payments/methods", label: paymentText.methods, icon: "wallet" as const },
    ...(superAdmin
      ? [
          { href: "/admins", label: t.admins, icon: "shield" as const },
          { href: "/audit-log", label: t.auditLog, icon: "log" as const },
        ]
      : []),
  ].map((tab) => ({ ...tab, active: under(tab.href) }));
  const inSettings = tabs.some((tab) => tab.active);
  const items: readonly NavItem[] = [
    { href: "/", label: t.dashboard, icon: "home", active: path === "/" },
    { href: "/students", label: t.students, icon: "users", active: under("/students") },
    { href: "/instructors", label: t.instructors, icon: "teach", active: under("/instructors") },
    { href: "/courses", label: courseText.nav, icon: "book", active: under("/courses") },
    { href: "/payments", label: paymentText.nav, icon: "wallet", active: under("/payments") && !inSettings },
    { href: "/registrations", label: registrationText.nav, icon: "edit", active: under("/registrations") },
    { href: "/account", label: t.settings, icon: "settings", active: inSettings },
  ];

  return (
    <AppShell
      path={`${path}?${query.get("page") ?? ""}`}
      menuLabel={t.menu}
      items={items}
      tabs={inSettings ? tabs : []}
      tabsLabel={t.settings}
      Link={Link}
      name={me.name}
      role={superAdmin ? t.superAdmin : t.admin}
      logoutLabel={t.logout}
      onLogout={() => void logout()}
    >
      {children}
    </AppShell>
  );
}
