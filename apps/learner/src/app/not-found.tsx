"use client";
/*
 * 404 as a scene, not a message: a big "404" whose 0 is a blinking cursor, and a console where the
 * missing path fails to `cd`, with Kobi leaning over the console's top edge.
 */
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { buttonClasses, Kobi, MonoLabel, useT } from "@cohort/ui";
import { SiteNav } from "@/components/shell/site-chrome";
import { stagger } from "@/components/motion";

export default function NotFound() {
  const t = useT();
  const router = useRouter();
  // this page is prerendered, so the real path is only known in the browser: fill it in after mount
  const pathname = usePathname();
  const [path, setPath] = React.useState("");
  React.useEffect(() => setPath(pathname || "/"), [pathname]);
  const shown = path.length > 36 ? path.slice(0, 35) + "…" : path;
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteNav links={false} />
      <main id="main" className="relative flex flex-1 items-center overflow-hidden">
        {/* Soft brand wash behind the scene. */}
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_70%_at_75%_45%,rgb(var(--brand-primary)/0.12),transparent_70%)]" />
        <div className="relative mx-auto grid w-full max-w-[1560px] items-center gap-14 px-4 py-12 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)] xl:gap-24 xl:px-12">
          <div className="rise-in min-w-0">
            <MonoLabel>{t("pages.notFound.label")}</MonoLabel>
            <p aria-hidden className="mt-4 flex items-center font-display text-[clamp(6rem,16vw,13rem)] font-extrabold leading-none tracking-tight text-fg">
              4
              <span className="mx-[0.06em] inline-flex h-[0.72em] w-[0.6em] items-center justify-center rounded-pill bg-brand-primary">
                <span className="caret-blink h-[0.34em] w-[0.12em] rounded-[2px] bg-white" />
              </span>
              4
            </p>
            <h1 className="mt-6 text-[clamp(1.75rem,3vw,2.5rem)] font-bold leading-[1.15]">
              {t("pages.notFound.lead")} <span className="text-brand-primary">{t("pages.notFound.accent")}</span>
            </h1>
            <p className="mt-2 max-w-[52ch] text-body text-fg-muted">{t("notFound.title")}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/" className={buttonClasses("primary", "lg")}>
                {t("notFound.home")} <ArrowRight className="h-5 w-5" aria-hidden />
              </Link>
              <button type="button" onClick={() => router.back()} className={buttonClasses("secondary", "lg")}>
                <ArrowLeft className="h-5 w-5" aria-hidden /> {t("notFound.back")}
              </button>
            </div>
          </div>

          <div aria-hidden className="relative pt-[200px]">
            <span className="pointer-events-none absolute right-6 top-0 z-10">
              <Kobi pose="thinking" size={240} decorative />
            </span>
            <div className="relative overflow-hidden rounded-card bg-console text-console-fg shadow-overlay">
              <div className="flex items-center gap-1.5 px-4 pt-3">
                <span className="h-2 w-2 rounded-full bg-console-fail/70" />
                <span className="h-2 w-2 rounded-full bg-console-accent/70" />
                <span className="h-2 w-2 rounded-full bg-console-pass/70" />
                <span className="ml-2 font-mono text-caption text-console-muted">cohort ~</span>
              </div>
              <div className="flex flex-col gap-2 p-5 pt-4 font-mono text-small">
                <p className="print-line" style={stagger(0)}>
                  <span className="text-console-accent">$</span> cd {shown}
                </p>
                <p className="print-line text-console-fail" style={stagger(1)}>
                  cd: {t("notFound.shellError")}: {shown}
                </p>
                <p className="print-line text-console-muted" style={stagger(2)}>
                  # {t("notFound.shellHint")}
                </p>
                <p className="print-line flex items-center" style={stagger(3)}>
                  <span className="text-console-accent">$</span>&nbsp;cd ~
                  <span className="caret-blink ml-1 inline-block h-4 w-2 bg-console-fg" />
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
