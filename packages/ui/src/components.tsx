import type { ButtonHTMLAttributes, ReactNode } from "react";
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { href?: string; variant?: "primary" | "secondary" | "ghost"; children: ReactNode };
export function Button({ href, variant = "primary", className = "", children, ...props }: ButtonProps) {
  const classes = `ui-button ui-button--${variant} ${className}`.trim();
  return href ? <a className={classes} href={href}>{children}</a> : <button className={classes} {...props}>{children}</button>;
}
export function ArrowUpRight() { return <span aria-hidden="true">↗</span>; }
