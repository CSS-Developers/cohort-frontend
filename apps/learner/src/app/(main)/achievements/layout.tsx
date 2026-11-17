"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn, useT } from "@cohort/ui";

const TABS = [
  { href: "/achievements", key: "overview" },
  { href: "/achievements/badges", key: "badges" },
  { href: "/achievements/leaderboard", key: "leaderboard" },
  { href: "/achievements/certificates", key: "certificates" },
] as const;

export default function AchievementsLayout({ children }: { children: React.ReactNode }) {
  const t = useT();
  const path = usePathname();
  return (
    <div className="mx-auto flex max-w-[1040px] flex-col gap-4">
      <h1 className="text-h1">{t("achievements.title")}</h1>
      <nav aria-label={t("achievements.title")} className="flex border-b-2 border-ink">
        {TABS.map((tab) => {
          const on = path === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={on ? "page" : undefined}
              className={cn("-mb-[2px] inline-flex min-h-touch flex-1 items-center justify-center border-b-4 px-2 text-small font-semibold sm:flex-none sm:px-4", on ? "border-brand-primary text-fg" : "border-transparent text-fg-muted hover:text-fg")}
            >
              {t(`achievements.tabs.${tab.key}`)}
            </Link>
          );
        })}
      </nav>
      {children}
    </div>
  );
}
