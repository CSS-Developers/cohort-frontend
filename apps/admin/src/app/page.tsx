"use client";
import Link from "next/link";
import { ArrowRight, BookOpenText, ClipboardCheck, ShieldCheck } from "lucide-react";
import { Card, useT } from "@cohort/ui";

export default function StaffHome() {
  const t = useT();
  const cards = [
    { href: "/mentor", label: t("home.openMentor"), icon: ClipboardCheck, title: t("shell.mentor") },
    { href: "/admin/users", label: t("home.openAdmin"), icon: ShieldCheck, title: t("shell.admin") },
    { href: "/admin/content", label: t("home.openContent"), icon: BookOpenText, title: t("shell.content") },
  ];
  return (
    <div className="flex w-full flex-col gap-4">
      <p className="font-mono text-caption uppercase tracking-[0.08em] text-fg-muted">{t("shell.eyebrow.admin")}</p>
      <h1 className="text-[clamp(1.75rem,2.6vw,2.25rem)] font-bold leading-[1.15]">{t("home.title")}</h1>
      <p className="max-w-reading text-small text-fg-muted">{t("home.body")}</p>
      <div className="mt-2 grid gap-4 sm:grid-cols-3">
        {cards.map((c, i) => (
          <Link key={c.href} href={c.href} className="group rise-in rounded-card" style={{ "--i": i } as React.CSSProperties}>
            <Card className="flex h-full min-h-[200px] flex-col gap-2 p-6 transition-[box-shadow,transform] duration-200 group-hover:-translate-y-0.5 group-hover:shadow-overlay">
              <span aria-hidden className="mb-3 flex h-12 w-12 items-center justify-center rounded-tile bg-brand-primary/10 text-brand-primary transition-colors group-hover:bg-brand-primary group-hover:text-brand-on">
                <c.icon className="h-6 w-6" />
              </span>
              <span className="font-display text-h2">{c.title}</span>
              <span className="mt-auto flex items-center gap-1.5 text-small font-semibold text-brand-primary">
                {c.label} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
              </span>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
