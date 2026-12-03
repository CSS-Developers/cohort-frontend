"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonClasses, Kobi, PageHero, useT } from "@cohort/ui";
import { SiteNav } from "@/components/shell/site-chrome";

export default function OfflinePage() {
  const t = useT();
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteNav links={false} />
      <main id="main" className="mx-auto flex w-full max-w-[1040px] flex-1 items-center px-4 py-10 sm:px-8">
        <PageHero
          className="w-full"
          eyebrow={t("pages.offline.label")}
          lead={t("pages.offline.lead")}
          accent={t("pages.offline.accent")}
          lede={t("offline.body")}
          actions={
            <Link href="/" className={buttonClasses("primary")}>
              {t("offline.home")} <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          }
          aside={<Kobi pose="resting" size={140} decorative />}
        />
      </main>
    </div>
  );
}
