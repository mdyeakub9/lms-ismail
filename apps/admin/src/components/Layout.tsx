import { AppShell, type IconName } from "@lms/ui";
import type { ReactNode } from "react";
import { courseText, noticeText, paymentText, registrationText, text, websiteText } from "../lib/messages.js";
import { Link, useLocation } from "../lib/router.js";
import { useMe, useSession } from "../lib/session.js";

const t = text.nav;

export function Layout({ children }: { children: ReactNode }) {
  const me = useMe();
  const { logout } = useSession();
  const { path } = useLocation();
  const superAdmin = me.role === "SUPER_ADMIN";
  const links: { href: string; label: string; icon: IconName }[] = [
    { href: "/", label: t.dashboard, icon: "home" },
    { href: "/students", label: t.students, icon: "users" },
    { href: "/instructors", label: t.instructors, icon: "teach" },
    { href: "/courses", label: courseText.nav, icon: "book" },
    { href: "/payments", label: paymentText.nav, icon: "wallet" },
    { href: "/registrations", label: registrationText.nav, icon: "edit" },
    { href: "/website", label: websiteText.nav, icon: "globe" },
    { href: "/notices", label: noticeText.nav, icon: "bell" },
    ...(superAdmin
      ? ([
          { href: "/admins", label: t.admins, icon: "shield" },
          { href: "/audit-log", label: t.auditLog, icon: "log" },
        ] as const)
      : []),
    { href: "/account", label: t.account, icon: "user" },
  ];
  const isActive = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));

  return (
    <AppShell
      brand={t.brand}
      menuLabel={t.menu}
      items={links.map((link) => ({ ...link, active: isActive(link.href) }))}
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
