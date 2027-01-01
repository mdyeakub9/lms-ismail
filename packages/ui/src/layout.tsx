import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { Logo } from "./art.js";
import { IconButton } from "./Button.js";
import { Avatar } from "./display.js";
import { Icon, type IconName } from "./Icon.js";

export type NavItem = { href: string; label: string; icon: IconName; active: boolean; /** Shorter label for the tab bar. */ short?: string };

/** The app's own router link: this package knows nothing about routing. */
export type LinkComponent = ComponentType<{ href: string; className?: string; children: ReactNode; "aria-current"?: "page" }>;

/** Side menu with the logged-in person, and the page on a white sheet beside it. On a computer both stay in place and only the content of the sheet scrolls. */
export function AppShell({
  path,
  menuLabel,
  items,
  tabs = [],
  tabsLabel,
  Link,
  name,
  role,
  logoutLabel,
  onLogout,
  tabBar = false,
  children,
}: {
  /** Address of the page: another one starts at its top. */
  path: string;
  menuLabel: string;
  items: readonly NavItem[];
  /** Pages that belong to the current menu item, as a row above the page. */
  tabs?: readonly NavItem[];
  tabsLabel?: string;
  Link: LinkComponent;
  name: string;
  role: string;
  logoutLabel: string;
  onLogout: () => void;
  /** On a phone, show the menu as a bar at the bottom, like an app. For up to five items; logging out is then on the account page. */
  tabBar?: boolean;
  children: ReactNode;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  // The keyboard scrolls what has the focus, so the sheet gets it with every new page.
  useEffect(() => {
    setMenuOpen(false);
    sheet.current?.scrollTo(0, 0);
    if (!document.querySelector("dialog[open]")) sheet.current?.focus({ preventScroll: true });
  }, [path]);
  // On a phone a tap outside the open menu or the Escape key closes it.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setMenuOpen(false); };
    const onPointer = (event: PointerEvent) => { if (!(event.target as Element).closest(".side")) setMenuOpen(false); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("pointerdown", onPointer); };
  }, [menuOpen]);
  return (
    <div className={tabBar ? "shell shell-tabs" : "shell"}>
      <div className="side">
        {tabBar ? null : <IconButton className="menu-button" icon={menuOpen ? "close" : "menu"} label={menuLabel} aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)} />}
        <Logo />
        <nav aria-label={menuLabel} className={menuOpen ? "open" : undefined} onClick={(event) => { if ((event.target as Element).closest("a")) setMenuOpen(false); }}>
          <ul>
            {items.map((item) => (
              <li key={item.href}>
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
      <div className="sheet" ref={sheet} tabIndex={-1}>
        <main className="content">
          {tabs.length > 0 ? (
            <nav className="subnav" aria-label={tabsLabel}>
              {tabs.map((tab) => (
                <Link key={tab.href} href={tab.href} {...(tab.active ? { "aria-current": "page" as const } : {})}>
                  <Icon name={tab.icon} size={16} />
                  {tab.label}
                </Link>
              ))}
            </nav>
          ) : null}
          {children}
        </main>
      </div>
    </div>
  );
}

/** Login, two-step and password pages: the form beside a photo of Darul Uloom Deoband. */
export function AuthLayout({ title, subtitle, children }: { title: string; subtitle?: string | undefined; children: ReactNode }) {
  return (
    <div className="auth-page">
      <main>
        <div className="auth-box">
          <Logo size={36} />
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
