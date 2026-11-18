"use client";
import Link from "next/link";
import { BookOpenText, ClipboardCheck, ShieldCheck } from "lucide-react";
import { Card, useT } from "@cohort/ui";

export default function StaffHome() {
  const t = useT();
  const cards = [
    { href: "/mentor", label: t("home.openMentor"), icon: ClipboardCheck, title: t("shell.mentor") },
    { href: "/admin/users", label: t("home.openAdmin"), icon: ShieldCheck, title: t("shell.admin") },
    { href: "/admin/content", label: t("home.openContent"), icon: BookOpenText, title: t("shell.content") },
  ];
  return (
    <div className="flex max-w-content flex-col gap-4">
      <p className="font-mono text-caption uppercase tracking-[0.08em] text-fg-muted">{t("shell.eyebrow.admin")}</p>
      <h1 className="text-[clamp(1.875rem,3.2vw,2.5rem)] font-bold leading-[1.02] tracking-[-0.045em]">{t("home.title")}</h1>
      <p className="max-w-reading text-small text-fg-muted">{t("home.body")}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        {cards.map((c) => (
          <Link key={c.href} href={c.href}>
            <Card className="flex h-full flex-col gap-2 hover:border-brand-primary">
              <c.icon className="h-5 w-5 text-brand-primary" aria-hidden />
              <span className="text-h3">{c.title}</span>
              <span className="text-small text-fg-muted">{c.label}</span>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
