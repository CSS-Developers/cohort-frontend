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
 * Build Mode buttons (design/REDESIGN.md): flat fills, no outlines, 10px corners, semibold sentence case.
 * Pressing scales the button down slightly instead of dropping it onto a lip.
 * Primary is brand teal (§18.1); accent is gold, kept for rewards.
 */
const buttonVariants: Record<ButtonVariant, string> = {
  primary: "border-transparent bg-brand-primary text-brand-on hover:bg-brand-primary-hover",
  accent: "border-transparent bg-brand-secondary text-brand-on-secondary hover:brightness-105",
  inverse: "border-transparent bg-inverse-action text-inverse-on-action hover:bg-brand-primary hover:text-white",
  // Tonal: a filled grey, no outline (Build Mode has no borders).
  secondary: "border-transparent bg-fg/[0.06] text-fg hover:bg-fg/[0.1]",
  ghost: "border-transparent text-brand-primary hover:bg-wash",
  // Text uses the page colour so it passes AA on both the light and the dark danger red.
  danger: "border-transparent bg-status-danger text-surface-base hover:opacity-90",
};
const buttonSizes: Record<ButtonSize, string> = {
  // 44px on phones (§21.2 touch targets), compact from 640px up for dense staff screens.
  sm: "min-h-touch px-4 text-small sm:h-10 sm:min-h-0",
  md: "min-h-[48px] px-5 text-body",
  lg: "min-h-[52px] px-6 text-body",
};

/** Button look for links that act as buttons (Continue, Resume…), so both stay identical (§17.3 #6). */
export function buttonClasses(variant: ButtonVariant = "primary", size: ButtonSize = "md", className?: string): string {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-input border font-semibold",
    "transition-[background-color,border-color,color,transform,filter] duration-100 ease-out",
    "active:scale-[0.98] [&>svg:last-child:not(:first-child)]:transition-transform hover:[&>svg:last-child:not(:first-child)]:translate-x-0.5",
    "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary",
    buttonVariants[variant],
    buttonSizes[size],
    className,
  );
}
