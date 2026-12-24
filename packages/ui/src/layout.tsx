import type { ComponentType, ReactNode } from "react";
import { BrandMark, LoginArt } from "./art.js";
import { IconButton } from "./Button.js";
import { Avatar } from "./display.js";
import { Icon, type IconName } from "./Icon.js";

export type NavItem = { href: string; label: string; icon: IconName; active: boolean };

/** The app's own router link: this package knows nothing about routing. */
export type LinkComponent = ComponentType<{ href: string; className?: string; children: ReactNode; "aria-current"?: "page" }>;

/** Side menu with the logged-in person, and the page beside it. */
export function AppShell({
  brand,
  menuLabel,
  items,
  Link,
  name,
  role,
  logoutLabel,
  onLogout,
  children,
}: {
  brand: string;
  menuLabel: string;
  items: readonly NavItem[];
  Link: LinkComponent;
  name: string;
  role: string;
  logoutLabel: string;
  onLogout: () => void;
  children: ReactNode;
}) {
  return (
    <div className="shell">
      <div className="side">
        <div className="brand"><BrandMark />{brand}</div>
        <nav aria-label={menuLabel}>
          <ul>
            {items.map((item) => (
              <li key={item.href}>
                <Link href={item.href} {...(item.active ? { className: "active", "aria-current": "page" as const } : {})}>
                  <Icon name={item.icon} />
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="who">
          <Avatar name={name} />
          <span><strong>{name}</strong><small>{role}</small></span>
          <IconButton icon="logout" label={logoutLabel} onClick={onLogout} />
        </div>
      </div>
      <main className="content">{children}</main>
    </div>
  );
}

/** Login, two-step and password pages: the form beside a drawing. */
export function AuthLayout({ brand, title, subtitle, children }: { brand: string; title: string; subtitle?: string | undefined; children: ReactNode }) {
  return (
    <div className="auth-page">
      <main>
        <div className="auth-box">
          <div className="brand"><BrandMark size={44} />{brand}</div>
          <div className="auth-title">
            <h1>{title}</h1>
            {subtitle ? <p>{subtitle}</p> : null}
          </div>
          {children}
        </div>
      </main>
      <div className="auth-art"><LoginArt /></div>
    </div>
  );
}
