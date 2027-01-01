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
  const links: { href: string; label: string; icon: IconName; group?: string }[] = [
    { href: "/", label: t.dashboard, icon: "home" },
    { href: "/students", label: t.students, icon: "users", group: t.groupPeople },
    { href: "/instructors", label: t.instructors, icon: "teach" },
    ...(superAdmin ? ([{ href: "/admins", label: t.admins, icon: "shield" }] as const) : []),
    { href: "/courses", label: courseText.nav, icon: "book", group: t.groupLearning },
    { href: "/payments", label: paymentText.nav, icon: "wallet" },
    { href: "/registrations", label: registrationText.nav, icon: "edit" },
    { href: "/website", label: websiteText.nav, icon: "globe", group: t.groupWebsite },
    { href: "/notices", label: noticeText.nav, icon: "bell" },
    ...(superAdmin ? ([{ href: "/audit-log", label: t.auditLog, icon: "log", group: t.groupSystem }] as const) : []),
    { href: "/account", label: t.account, icon: "user", ...(superAdmin ? {} : { group: t.groupSystem }) },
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
