/*
 * Class helpers with no React and no "use client", so server components
 * (the no-JavaScript landing page, §19.1) can use them too.
 */
export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

/*
 * Neobrutalist buttons inside §18: 2px ink border, flat fill, 6px radius, semibold (600),
 * a 1px press nudge (150ms) instead of offset shadows (§18.3: flat, no elevation on buttons).
 */
const buttonVariants: Record<ButtonVariant, string> = {
  primary: "border-ink bg-brand-primary text-brand-on hover:bg-brand-primary-hover",
  secondary: "border-ink bg-surface-raised text-fg hover:bg-brand-secondary hover:text-brand-on-secondary",
  ghost: "border-transparent text-fg hover:border-ink hover:bg-surface-sunken",
  // Text uses the page colour so it passes AA on both the light and the dark danger red.
  danger: "border-ink bg-status-danger text-surface-base hover:opacity-90",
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
    "inline-flex items-center justify-center gap-2 rounded-input border-2 font-semibold uppercase tracking-wide",
    "transition-[background-color,color,transform] duration-150 ease-out active:translate-y-px",
    "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary",
    buttonVariants[variant],
    buttonSizes[size],
    className,
  );
}
