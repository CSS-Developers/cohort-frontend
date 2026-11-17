"use client";
import Link from "next/link";
import { buttonClasses, EmptyState, Kobi, useT } from "@cohort/ui";

export default function OfflinePage() {
  const t = useT();
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <EmptyState
        illustration={<Kobi pose="resting" size={112} decorative />}
        title={t("offline.title")}
        body={t("offline.body")}
        action={
          <Link href="/" className={buttonClasses("primary")}>
            {t("offline.home")}
          </Link>
        }
      />
    </main>
  );
}
