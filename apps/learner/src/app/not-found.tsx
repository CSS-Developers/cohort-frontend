"use client";
import Link from "next/link";
import { buttonClasses, EmptyState, Kobi, useT } from "@cohort/ui";

export default function NotFound() {
  const t = useT();
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <EmptyState
        illustration={<Kobi pose="concerned" size={112} decorative />}
        title={t("notFound.title")}
        action={
          <Link href="/" className={buttonClasses("primary")}>
            {t("notFound.home")}
          </Link>
        }
      />
    </main>
  );
}
