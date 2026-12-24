import { Button } from "@lms/ui";
import type { ReactNode } from "react";
import { courseText } from "../lib/messages.js";
import { Link, useLocation } from "../lib/router.js";
import { useMe, useSession } from "../lib/session.js";

export function Layout({ children }: { children: ReactNode }) {
  const me = useMe();
  const { logout } = useSession();
  const { path } = useLocation();
  const superAdmin = me.role === "SUPER_ADMIN";
  const links: [string, string][] = [
    ["/", "Dashboard"],
    ["/students", "Students"],
    ["/instructors", "Instructors"],
    ["/courses", courseText.nav],
    ...(superAdmin ? ([["/admins", "Admins"], ["/audit-log", "Audit log"]] as [string, string][]) : []),
    ["/account", "My account"],
  ];
  const isActive = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));

  return (
    <div className="shell">
      <nav className="side">
        <div className="brand">LMS Admin</div>
        <ul>
          {links.map(([href, label]) => (
            <li key={href}>
              <Link href={href} className={isActive(href) ? "active" : undefined}>{label}</Link>
            </li>
          ))}
        </ul>
        <div className="who">
          <strong>{me.name}</strong>
          <small>{superAdmin ? "Super Admin" : "Admin"}</small>
          <Button onClick={() => void logout()}>Log out</Button>
        </div>
      </nav>
      <main className="content">{children}</main>
    </div>
  );
}
