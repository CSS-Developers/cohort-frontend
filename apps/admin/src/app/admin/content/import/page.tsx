"use client";
import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Download, Upload } from "lucide-react";
import { Button, Card, Field, Input, Textarea, useT } from "@cohort/ui";
import { api, errorMessage } from "@/lib/api";

const TEMPLATE = `type,exam_code,domain,objective,difficulty,stem,option_a,option_b,option_c,option_d,correct,original_confirmed
single,SY0-701,4.0 Security Operations,4.1,2,Which port does SSH use by default?,21,22,23,25,b,yes
multi,SY0-701,2.0 Threats,2.4,3,Which TWO are signs of a brute-force attack?,Many failed logins,Account lockouts,Low disk space,A new printer,a|b,yes
`;

export default function ImportPage() {
  const t = useT();
  const qc = useQueryClient();
  const [csv, setCsv] = React.useState("");
  const run = useMutation({ mutationFn: () => api.cmsImportCsv(csv), onSuccess: () => void qc.invalidateQueries({ queryKey: ["cms"] }) });

  const templateHref = React.useMemo(() => `data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE)}`, []);

  return (
    <div className="flex max-w-[860px] flex-col gap-4">
      <div>
        <p className="font-mono text-caption uppercase tracking-[0.08em] text-fg-muted">{t("shell.eyebrow.content")}</p>
        <h1 className="text-[clamp(1.875rem,3.2vw,2.5rem)] font-bold leading-[1.02] tracking-[-0.045em]">{t("cms.importTitle")}</h1>
        <p className="text-small text-fg-muted">{t("cms.importIntro")}</p>
      </div>
      <a href={templateHref} download="cohort-questions-template.csv" className="inline-flex min-h-touch items-center gap-2 self-start text-small font-medium text-brand-primary">
        <Download className="h-4 w-4" aria-hidden /> {t("cms.template")}
      </a>
      <Card className="flex flex-col gap-3">
        <Field id="csv-file" label={t("cms.file")}>
          {(p) => (
            <Input
              {...p}
              type="file"
              accept=".csv,text/csv"
              className="py-2"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) setCsv(await f.text());
              }}
            />
          )}
        </Field>
        <Field id="csv-text" label={t("cms.paste")}>
          {(p) => <Textarea {...p} rows={8} className="font-mono text-caption" spellCheck={false} value={csv} onChange={(e) => setCsv(e.target.value)} placeholder={TEMPLATE} />}
        </Field>
        <Button className="self-start" icon={<Upload className="h-4 w-4" aria-hidden />} disabled={!csv.trim()} loading={run.isPending} onClick={() => run.mutate()}>
          {t("cms.import")}
        </Button>
        {run.isError && (
          <p role="alert" className="text-small text-status-danger">
            {errorMessage(run.error)}
          </p>
        )}
        {run.data && (
          <div role="status" className="flex flex-col gap-2">
            <p className="text-small font-medium text-status-success">{t("cms.imported", { n: run.data.imported })}</p>
            {run.data.errors.length > 0 && (
              <ul className="flex flex-col gap-1">
                {run.data.errors.map((e) => (
                  <li key={e.row} className="text-small text-status-danger">
                    {t("cms.rowError", { row: e.row, message: e.message })}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
