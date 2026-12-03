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
      {/* Flat segmented control: the active tab is a raised chip inside one sunken track. */}
      <nav aria-label={t("achievements.title")} className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
        <div className="inline-flex gap-1 rounded-tile bg-fg/[0.06] p-1">
        {TABS.map((tab) => {
          const on = path === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={on ? "page" : undefined}
              className={cn("inline-flex min-h-[40px] shrink-0 items-center justify-center whitespace-nowrap rounded-input px-4 text-small font-semibold transition-colors", on ? "bg-surface-raised text-fg shadow-[0_1px_2px_rgb(0_0_0/0.08)]" : "text-fg-muted hover:text-fg")}
            >
              {t(`achievements.tabs.${tab.key}`)}
            </Link>
          );
        })}
        </div>
      </nav>
      {children}
    </div>
  );
}
