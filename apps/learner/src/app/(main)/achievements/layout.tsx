"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn, Kobi, PageHero, useT } from "@cohort/ui";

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
    <div className="flex flex-col gap-4">
      <PageHero
        eyebrow={t("pages.achievements.label")}
        lead={t("pages.achievements.lead")}
        accent={t("pages.achievements.accent")}
        lede={t("pages.achievements.lede")}
        aside={<Kobi pose="well-done" size={88} decorative className="hidden sm:block" />}
      />
      <nav aria-label={t("achievements.title")} className="grid grid-cols-2 border-b border-ink min-[420px]:flex">
        {TABS.map((tab) => {
          const on = path === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={on ? "page" : undefined}
              className={cn("-mb-px inline-flex min-h-touch min-w-0 flex-1 items-center justify-center break-words border-b-2 px-2 text-center text-small font-semibold sm:flex-none sm:px-4", on ? "border-brand-primary text-fg" : "border-transparent text-fg-muted hover:text-fg")}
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
