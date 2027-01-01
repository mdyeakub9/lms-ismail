import type { ReactNode } from "react";
import { Avatar } from "./display.js";
import { Icon, type IconName } from "./Icon.js";

// Parts of a settings page such as "My account": who it is about, then one segment per subject (REQ-GLB-010).

/** The person at the top of the page, with status badges below the name. */
export function ProfileHeader({ name, detail, children }: { name: string; detail: string; children?: ReactNode }) {
  return (
    <section className="profile">
      <Avatar name={name} />
      <div>
        <h2 dir="auto">{name}</h2>
        <p>{detail}</p>
        {children ? <div className="profile-badges">{children}</div> : null}
      </div>
    </section>
  );
}

/** One segment: its title and help on the left, its rows in a card on the right. */
export function SettingsSection({ title, help, children }: { title: string; help: string; children: ReactNode }) {
  return (
    <section className="settings">
      <header>
        <h2>{title}</h2>
        <p className="muted">{help}</p>
      </header>
      <div className="card card-flush settings-rows">{children}</div>
    </section>
  );
}

/** One setting: what it is, its value or explanation, and the button that changes it. */
export function SettingsRow({ icon, title, badge, children, action }: { icon: IconName; title: string; badge?: ReactNode; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="settings-row">
      <span className="tile tile-neutral"><Icon name={icon} size={18} /></span>
      <div className="grow">
        <h3>{title} {badge}</h3>
        <p className="muted">{children}</p>
      </div>
      {action ? <div className="actions">{action}</div> : null}
    </div>
  );
}
