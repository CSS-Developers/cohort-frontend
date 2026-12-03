"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Button, Card, Field, Input, PageHero, useT } from "@cohort/ui";
import { PublicShell } from "@/components/shell/public-shell";

export default function VerifyLookupPage() {
  const t = useT();
  const router = useRouter();
  const [id, setId] = React.useState("");
  return (
    <PublicShell wide>
      <div className="mx-auto grid w-full max-w-[1040px] gap-8 lg:grid-cols-[minmax(0,1fr)_460px] lg:items-center lg:gap-12 lg:py-16">
      <PageHero eyebrow={t("pages.verify.label")} lead={t("pages.verify.lead")} accent={t("pages.verify.accent")} lede={t("pages.verify.lede")} />
      <Card className="flex flex-col gap-4 p-5 sm:p-8">
        <p className="text-small">{t("verify.lookupBody")}</p>
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (id.trim()) router.push(`/verify/${encodeURIComponent(id.trim().toUpperCase())}`);
          }}
        >
          <Field id="cert-id" label={t("verify.idLabel")} hint={t("verify.idHint")}>
            {(p) => <Input {...p} value={id} onChange={(e) => setId(e.target.value)} className="font-mono" autoCapitalize="characters" placeholder="CHT-SEC-2027-04821" />}
          </Field>
          <Button type="submit" className="self-start" icon={<Search className="h-4 w-4" aria-hidden />} disabled={!id.trim()}>
            {t("verify.check")}
          </Button>
        </form>
      </Card>
      </div>
    </PublicShell>
  );
}
