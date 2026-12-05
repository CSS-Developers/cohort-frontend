"use client";
import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Upload } from "lucide-react";
import { Button, Card, Field, Input, Select, Textarea, useT } from "@cohort/ui";
import { USE_MOCK, api, errorMessage } from "@/lib/api";

/** The backend's exact columns. options and answer_key are JSON; row numbers count the header as row 1. */
const API_TEMPLATE = `row_id,type,difficulty,exam_code,domain,objective_code,stem,options,answer_key,explanation,original_confirmed,scoring_rule,parent_row_id
ssh-port,single,2,SY0-701,4.0 Security Operations,4.1,Which port does SSH use by default?,"[{""id"":""a"",""text"":""21""},{""id"":""b"",""text"":""22""},{""id"":""c"",""text"":""23""},{""id"":""d"",""text"":""25""}]","{""correct"":""b""}",SSH listens on TCP port 22 unless configured otherwise.,true,,
brute-force,multi,3,SY0-701,2.0 Threats,2.4,Which TWO are signs of a brute-force attack?,"[{""id"":""a"",""text"":""Many failed logins""},{""id"":""b"",""text"":""Account lockouts""},{""id"":""c"",""text"":""Low disk space""},{""id"":""d"",""text"":""A new printer""}]","{""correct"":[""a"",""b""]}",Repeated failures and lockouts point to password guessing.,true,"{""mode"":""partial""}",
`;

/** The demo's simplified columns. */
const MOCK_TEMPLATE = `type,exam_code,domain,objective,difficulty,stem,option_a,option_b,option_c,option_d,correct,original_confirmed
single,SY0-701,4.0 Security Operations,4.1,2,Which port does SSH use by default?,21,22,23,25,b,yes
multi,SY0-701,2.0 Threats,2.4,3,Which TWO are signs of a brute-force attack?,Many failed logins,Account lockouts,Low disk space,A new printer,a|b,yes
`;

const TEMPLATE = USE_MOCK ? MOCK_TEMPLATE : API_TEMPLATE;

export default function ImportPage() {
  const t = useT();
  const qc = useQueryClient();
  const [csv, setCsv] = React.useState("");
  const catalogue = useQuery({ queryKey: ["cms-catalogue"], queryFn: () => api.cmsCatalogue() });
  const tracks = catalogue.data?.tracks ?? [];
  const [trackId, setTrackId] = React.useState("");
  const track = trackId || tracks[0]?.id || "";
  const run = useMutation({ mutationFn: () => api.cmsImportCsv(csv, track || undefined), onSuccess: () => void qc.invalidateQueries({ queryKey: ["cms"] }) });

  const templateHref = React.useMemo(() => `data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE)}`, []);

  return (
    <div className="flex max-w-[860px] flex-col gap-4">
      <div>
        <p className="font-mono text-caption uppercase tracking-[0.08em] text-fg-muted">{t("shell.eyebrow.content")}</p>
        <h1 className="text-[clamp(1.75rem,2.6vw,2.25rem)] font-bold leading-[1.15]">{t("cms.importTitle")}</h1>
        <p className="text-small text-fg-muted">{t(USE_MOCK ? "cms.importIntro" : "cms.importIntroAtomic")}</p>
      </div>
      <a href={templateHref} download="cohort-questions-template.csv" className="inline-flex min-h-touch items-center gap-2 self-start text-small font-medium text-brand-primary">
        <Download className="h-4 w-4" aria-hidden /> {t("cms.template")}
      </a>
      <Card className="flex flex-col gap-3">
        {tracks.length > 1 && (
          <Field id="csv-track" label={t("cms.track")}>
            {(p) => (
              <Select {...p} className="!w-72" value={track} onChange={(e) => setTrackId(e.target.value)}>
                {tracks.map((tr) => (
                  <option key={tr.id} value={tr.id}>
                    {tr.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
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
