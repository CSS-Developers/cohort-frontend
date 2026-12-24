/*
 * Public landing page (§19.1), the 3D-world pass (Dec 2026). The top of the page is a tour of
 * Kobi's world: a small 3D world pinned behind the copy, and scrolling walks Kobi from
 * island to island (the gate, a lesson, the terminal, the streak trail, the league, the castle
 * where certificates get stamped, then night falls at the camp, where a signpost points to every
 * track). Each stop does its thing when he arrives. After the tour it stays night: a question to answer, FAQs, the closing line, the footer. three.js loads after first paint; copy is plain page
 * content. No invented user counts or testimonials (§23).
 */
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, BrainCircuit, Cloud, Code2, Cpu, Database, Plus, ShieldCheck } from "lucide-react";
import { Wordmark } from "@cohort/ui";
import { buttonClasses, cn, translate } from "@cohort/ui/server";
import messages from "@/messages/en.json";
import { SiteNav } from "@/components/shell/site-chrome";
import { Reveal } from "@/components/landing/reveal";
import { KineticTitle } from "@/components/landing/motion";
import { WorldTour } from "@/components/world/world-tour";
import { LessonCard } from "@/components/landing/lesson-card";
import { DustKobi, PixelKobi } from "@/components/landing/kobi-art";
import { SmoothScroll } from "@/components/landing/smooth-scroll";

const t = (k: string, v?: Record<string, string | number>) => translate(messages, k, v);
const v5 = messages.landing.v5;
const w = messages.landing.world;
const more = messages.landing.more;

const QS = [1, 2, 3].map((n) => ({
  topic: t(`landing.v5.q${n}Topic`),
  q: t(`landing.v5.q${n}`),
  code: n === 1 ? v5.q1Code : undefined,
  options: [t(`landing.v5.q${n}a`), t(`landing.v5.q${n}b`), t(`landing.v5.q${n}c`)],
  answer: n === 3 ? 2 : 1,
  hint: t(`landing.v5.h${n}`),
}));

export const metadata: Metadata = { title: { absolute: "Cohort Learn: the fun way to learn real skills" } };

const TRACKS = [
  { key: "cybersecurity", Icon: ShieldCheck, tile: "bg-brand-primary", open: true },
  { key: "cloud", Icon: Cloud, tile: "bg-sky", open: false },
  { key: "data", Icon: Database, tile: "bg-gem", open: false },
  { key: "ai", Icon: BrainCircuit, tile: "bg-flame", open: false },
  { key: "software", Icon: Code2, tile: "bg-status-success", open: false },
  { key: "robotics", Icon: Cpu, tile: "bg-[#0B0E14]", open: false },
] as const;

const col = "mx-auto w-full max-w-[1040px] px-5 sm:px-8";
const titleCls = "mt-3 font-brand text-[clamp(2.3rem,4.8vw,3.8rem)] font-extrabold leading-[1] tracking-[-0.02em] text-white";
const wide = "w-full uppercase tracking-[0.06em] sm:w-[340px]";

export default function Welcome() {
  return (
    <div className="min-h-dvh overflow-x-clip bg-surface-raised">
      <SmoothScroll />
      <SiteNav />

      <main id="main">
        <WorldTour
          signs={TRACKS.map(({ key, open }) => ({ label: t(`landing.tracks.${key}.name`), note: open ? undefined : v5.soon, open }))}
          stops={[
            {
              id: "start",
              hero: true,
              label: w.gate,
              title: v5.heroTitle,
              body: w.s1Body,
              extra: (
                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                  <Link href="/signup" className={buttonClasses("primary", "lg", "whitespace-nowrap uppercase tracking-[0.06em]")}>
                    {v5.start}
                  </Link>
                  <Link href="/login" className={"inline-flex min-h-[52px] items-center justify-center whitespace-nowrap rounded-input bg-white/10 px-6 font-semibold uppercase tracking-[0.06em] text-white transition-colors hover:bg-white/20"}>
                    {v5.haveAccount}
                  </Link>
                </div>
              ),
            },
            { id: "method", label: w.phone, title: v5.s2Title, body: v5.s1Body },
            { id: "terminal", label: w.terminal, title: v5.s3Title, body: v5.s3Body },
            { id: "streak", label: w.streak, title: w.s4Title, body: w.s4Body },
            { id: "league", label: w.league, title: w.leagueTitle, body: w.leagueBody },
            {
              id: "certificate",
              label: w.cert,
              title: v5.s5Title,
              body: v5.s5Body,
              extra: (
                <Link href="/verify/CHT-SEC-2027-04821" className="mt-6 inline-flex min-h-touch items-center gap-1.5 font-semibold text-[#8FA8FF] hover:underline">
                  {t("landing.v2.certTry")} <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              ),
            },
            {
              id: "tracks",
              dark: true,
              label: w.camp,
              title: v5.freeTitle,
              body: v5.freeBody,
              extra: (
                <>
                  <Link href="/signup" className={buttonClasses("inverse", "lg", "mt-7 whitespace-nowrap uppercase tracking-[0.06em]")}>
                    {v5.freeCta}
                  </Link>
                  <p className="mt-9 font-mono text-caption font-bold uppercase tracking-[0.12em] text-white/55">{w.pickTrack}</p>
                  <ul aria-label={v5.tracksAria} className="mt-3 flex max-w-[30rem] flex-wrap gap-2">
                    {TRACKS.map(({ key, Icon, tile, open }) => (
                      <li key={key}>
                        <Link
                          href={open ? "/signup" : "#tracks"}
                          aria-disabled={!open || undefined}
                          className={cn(
                            "flex min-h-touch items-center gap-2 rounded-pill py-1.5 pl-1.5 pr-3.5 text-small font-semibold transition-colors",
                            open ? "bg-white text-[#0B1028] hover:bg-white/90" : "bg-white/[0.08] text-white/70 hover:bg-white/[0.14]",
                          )}
                        >
                          <span aria-hidden className={cn("flex h-7 w-7 items-center justify-center rounded-pill text-white", tile, !open && "opacity-70")}>
                            <Icon className="h-4 w-4" />
                          </span>
                          {t(`landing.tracks.${key}.name`)}
                          {!open && <span className="font-mono text-caption uppercase tracking-[0.08em] text-white/45">{v5.soon}</span>}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              ),
            },
          ]}
        />

        {/* After the tour it stays night: try a question, the questions people ask, then the close. */}
        <div className="night-sky text-white">
          <Reveal as="section" aria-labelledby="try-h" className={`${col} grid min-h-[90vh] items-center gap-12 py-24 md:grid-cols-[1fr_1.25fr] md:gap-10`}>
            <div>
              <p className="font-mono text-caption font-bold uppercase tracking-[0.12em] text-[#9DB4FF]">{more.tryLabel}</p>
              <KineticTitle id="try-h" text={more.tryTitle} className={titleCls} />
              <p className="rv mt-5 max-w-[26rem] text-[1.06rem] leading-relaxed text-white/75">{more.tryBody}</p>
            </div>
            <LessonCard questions={QS} copy={{ right: v5.quizRight, next: v5.quizNext, pick: v5.quizPick }} />
          </Reveal>

          <Reveal as="section" aria-labelledby="faq-h" className={`${col} grid gap-10 py-24 md:grid-cols-[1fr_1.4fr] md:gap-16`}>
            <div>
              <p className="font-mono text-caption font-bold uppercase tracking-[0.12em] text-[#9DB4FF]">{more.faqLabel}</p>
              <KineticTitle id="faq-h" text={more.faqTitle} className={titleCls} />
              {/* Kobi, gathering out of dust as you scroll; push him around with the pointer */}
              <DustKobi pose="thinking" className="mt-6 h-[360px] w-full max-w-[400px] md:h-[440px]" />
            </div>
            <div className="rv flex flex-col gap-3">
              {[1, 2, 3, 4, 5].map((n) => (
                <details key={n} className="group rounded-[20px] bg-white/[0.06] transition-colors open:bg-white/[0.1] hover:bg-white/[0.09]">
                  <summary className="flex min-h-touch cursor-pointer list-none items-center justify-between gap-4 px-6 py-5 font-brand text-[1.2rem] font-bold [&::-webkit-details-marker]:hidden">
                    {t(`landing.more.q${n}`)}
                    <Plus aria-hidden className="h-5 w-5 shrink-0 text-[#9DB4FF] transition-transform duration-300 [transition-timing-function:var(--expo)] group-open:rotate-45" />
                  </summary>
                  <p className="px-6 pb-6 text-[1.02rem] leading-relaxed text-white/75">{t(`landing.more.a${n}`)}</p>
                </details>
              ))}
            </div>
          </Reveal>

          {/* Close: a big centred line and button, Kobi waving off, then the wave into the footer. */}
          <Reveal as="section" aria-labelledby="close-h" className="relative pt-24">
            <div className={`${col} rv flex flex-col items-center text-center`}>
              <KineticTitle id="close-h" text={v5.closeTitle} className="font-brand text-[clamp(2.8rem,6.5vw,5.2rem)] font-extrabold leading-[1] tracking-[-0.025em] text-white" />
              <Link href="/signup" className={buttonClasses("primary", "lg", `${wide} mt-9`)}>
                {v5.start}
              </Link>
            </div>
            {/* Kobi in pixels, stacking up block by block as you scroll in */}
            <div className="relative z-10 mx-auto mt-8 flex justify-center">
              <PixelKobi pose="hello" className="h-[320px] w-[320px] sm:h-[400px] sm:w-[400px]" />
            </div>
            <svg aria-hidden viewBox="0 0 1440 120" preserveAspectRatio="none" className="mt-4 block h-[120px] w-full text-[#3B5BDB]">
              <path d="M0 40 C 240 40 300 110 520 110 L 920 110 C 1140 110 1200 40 1440 40 L1440 120 L0 120 Z" fill="currentColor" />
            </svg>
          </Reveal>
        </div>
      </main>

      {/* fixed cobalt, not the theme token: the token lightens in dark mode and white text on it fails contrast */}
      <footer className="bg-[#3B5BDB] text-white">
        <div className={`${col} grid gap-10 pb-14 pt-6 sm:grid-cols-2 md:grid-cols-4`}>
          <div>
            <Link href="/welcome" aria-label={t("shell.appName")} className="inline-flex min-h-touch items-center">
              <Wordmark className="text-white" />
            </Link>
            <p className="mt-2 text-small text-white/90">{t("site.tagline")}</p>
          </div>
          {(
            [
              ["colLearn", [["/welcome#tracks", v5.tracks], ["/welcome#method", v5.how]]],
              ["colAccount", [["/signup", v5.signup], ["/login", v5.login]]],
              [
                "colTrust",
                [
                  ["/verify", t("landing.footer.verify")],
                  ["/legal#privacy", t("landing.footer.privacy")],
                  ["/legal#terms", t("landing.footer.terms")],
                  ["/legal#disclosure", t("landing.footer.disclosure")],
                ],
              ],
            ] as const
          ).map(([k, links]) => (
            <nav key={k} aria-label={t(`landing.v5.${k}`)}>
              <p className="font-brand text-[1.05rem] font-extrabold">{t(`landing.v5.${k}`)}</p>
              <ul className="mt-2 flex flex-col">
                {links.map(([href, label]) => (
                  <li key={href}>
                    <Link href={href} className="inline-flex min-h-touch items-center text-small font-semibold text-white/90 hover:text-white">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </footer>
    </div>
  );
}
