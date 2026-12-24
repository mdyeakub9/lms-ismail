import type { ButtonHTMLAttributes } from "react";
import { Icon, type IconName } from "./Icon.js";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { icon?: IconName };

/** `className`: "primary" (main action), "danger", "quiet", or nothing for the normal button. */
export function Button({ type = "button", icon, children, ...props }: ButtonProps) {
  return (
    <button type={type} {...props}>
      {icon ? <Icon name={icon} size={18} /> : null}
      {children}
    </button>
  );
}

/** A button that shows only an icon. The label is read by screen readers and shown on hover. */
export function IconButton({ icon, label, className = "", ...props }: Omit<ButtonProps, "children"> & { icon: IconName; label: string }) {
  return <Button className={`icon-button ${className}`.trim()} icon={icon} aria-label={label} title={label} {...props} />;
}
