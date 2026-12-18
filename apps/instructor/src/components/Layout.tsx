import { Button } from "@lms/ui";
import type { ReactNode } from "react";
import { text } from "../lib/messages.js";
import { Link, useLocation } from "../lib/router.js";
import { useMe, useSession } from "../lib/session.js";

export function Layout({ children }: { children: ReactNode }) {
  const me = useMe();
  const { logout } = useSession();
  const { path } = useLocation();
  const links: [string, string][] = [
    ["/", text.nav.courses],
    ["/account", text.nav.account],
  ];
  const isActive = (href: string) => (href === "/" ? path === "/" || path.startsWith("/courses/") : path === href);

  return (
    <div className="shell">
      <nav className="side">
        <div className="brand">{text.nav.brand}</div>
        <ul>
          {links.map(([href, label]) => (
            <li key={href}>
              <Link href={href} className={isActive(href) ? "active" : undefined}>{label}</Link>
            </li>
          ))}
        </ul>
        <div className="who">
          <strong>{me.name}</strong>
          <small>{text.nav.role}</small>
          <Button onClick={() => void logout()}>{text.nav.logout}</Button>
        </div>
      </nav>
      <main className="content">{children}</main>
    </div>
  );
}
