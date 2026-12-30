import { useEffect, useRef, type ComponentType, type ReactNode } from "react";
import { BrandMark } from "./art.js";
import { IconButton } from "./Button.js";
import { Avatar } from "./display.js";
import { Icon, type IconName } from "./Icon.js";

export type NavItem = { href: string; label: string; icon: IconName; active: boolean; /** Heading above this item: the start of a group. */ group?: string | undefined; /** Shorter label for the tab bar. */ short?: string };

/** The app's own router link: this package knows nothing about routing. */
export type LinkComponent = ComponentType<{ href: string; className?: string; children: ReactNode; "aria-current"?: "page" }>;

/** Side menu with the logged-in person, and the page on a white sheet beside it. */
export function AppShell({
  brand,
  menuLabel,
  items,
  Link,
  name,
  role,
  logoutLabel,
  onLogout,
  tabBar = false,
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
  /** On a phone, show the menu as a bar at the bottom, like an app. For up to five items; logging out is then on the account page. */
  tabBar?: boolean;
  children: ReactNode;
}) {
  const nav = useRef<HTMLElement>(null);
  const active = items.find((item) => item.active)?.href;
  // On a phone the menu is one row that scrolls sideways: keep the current page's link in view.
  useEffect(() => {
    const row = nav.current;
    const link = row?.querySelector<HTMLElement>("[aria-current]");
    if (row && link) row.scrollLeft = link.offsetLeft - (row.clientWidth - link.offsetWidth) / 2;
  }, [active]);
  return (
    <div className={tabBar ? "shell shell-tabs" : "shell"}>
      <div className="side">
        <div className="brand"><BrandMark size={28} />{brand}</div>
        <nav ref={nav} aria-label={menuLabel}>
          <ul>
            {items.map((item) => (
              <li key={item.href}>
                {item.group ? <div className="nav-group">{item.group}</div> : null}
                <Link href={item.href} {...(item.active ? { className: "active", "aria-current": "page" as const } : {})}>
                  <Icon name={item.icon} size={18} />
                  <span className="nav-label">{item.label}</span>
                  {tabBar ? <span className="tab-label" aria-hidden="true">{item.short ?? item.label}</span> : null}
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
      <div className="sheet"><main className="content">{children}</main></div>
    </div>
  );
}

/** Login, two-step and password pages: the form beside a photo of Darul Uloom Deoband. */
export function AuthLayout({ brand, title, subtitle, children }: { brand: string; title: string; subtitle?: string | undefined; children: ReactNode }) {
  return (
    <div className="auth-page">
      <main>
        <div className="auth-box">
          <div className="brand"><BrandMark size={36} />{brand}</div>
          <div className="auth-title">
            <h1>{title}</h1>
            {subtitle ? <p>{subtitle}</p> : null}
          </div>
          {children}
        </div>
      </main>
      <div className="auth-photo" />
    </div>
  );
}
