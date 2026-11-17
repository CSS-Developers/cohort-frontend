"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Button, Card, Field, Input, useT } from "@cohort/ui";
import { PublicShell } from "@/components/shell/public-shell";

export default function VerifyLookupPage() {
  const t = useT();
  const router = useRouter();
  const [id, setId] = React.useState("");
  return (
    <PublicShell>
      <Card className="flex flex-col gap-4 p-5">
        <h1 className="text-h1">{t("verify.lookupTitle")}</h1>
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
    </PublicShell>
  );
}
