/*
 * Class helpers with no React and no "use client", so server components
 * (the no-JavaScript landing page, §19.1) can use them too.
 */
export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export type ButtonVariant = "primary" | "accent" | "secondary" | "ghost" | "danger" | "inverse";
export type ButtonSize = "sm" | "md" | "lg";

/*
 * Buttons in branch A's style: flat fill, hairline outline on secondary, 6px radius,
 * semibold sentence case, a 1px press nudge (150ms) and no shadow (§18.3).
 * Primary is ink, as in A; accent (teal) is for the landing page's main call to action.
 * Note: §18.1 gives main buttons to brand-primary. Swap primary and accent to follow it.
 */
const buttonVariants: Record<ButtonVariant, string> = {
  primary: "border-transparent bg-fg text-surface-raised hover:opacity-90",
  accent: "border-transparent bg-brand-primary text-brand-on hover:bg-brand-primary-hover",
  inverse: "border-transparent bg-inverse-action text-inverse-on-action hover:opacity-90",
  secondary: "border-ink bg-surface-raised text-fg hover:border-control hover:bg-surface-sunken",
  ghost: "border-transparent text-fg hover:bg-surface-sunken",
  // Text uses the page colour so it passes AA on both the light and the dark danger red.
  danger: "border-transparent bg-status-danger text-surface-base hover:opacity-90",
};
const buttonSizes: Record<ButtonSize, string> = {
  // 44px on phones (§21.2 touch targets), compact from 640px up for dense staff screens.
  sm: "min-h-touch px-3 text-small sm:h-9 sm:min-h-0",
  md: "min-h-touch px-4 text-small",
  lg: "min-h-[52px] px-6 text-body",
};

/** Button look for links that act as buttons (Continue, Resume…), so both stay identical (§17.3 #6). */
export function buttonClasses(variant: ButtonVariant = "primary", size: ButtonSize = "md", className?: string): string {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-input border font-semibold",
    "transition-[background-color,color,transform] duration-150 ease-out active:translate-y-px",
    "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary",
    buttonVariants[variant],
    buttonSizes[size],
    className,
  );
}
