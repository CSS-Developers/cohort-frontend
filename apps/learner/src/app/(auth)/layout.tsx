import { SiteFooter, SiteNav } from "@/components/shell/site-chrome";
import { AuthIntro } from "@/components/auth/auth-intro";

/* Sign-in pages in branch A's layout: headline on the left, form card on the right; stacked on phones. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteNav links={false} />
      <main id="main" className="mx-auto grid w-full max-w-[1240px] flex-1 items-center gap-10 px-4 py-10 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(340px,460px)] lg:gap-20 lg:py-16">
        <AuthIntro />
        <div className="w-full">{children}</div>
      </main>
      <SiteFooter />
    </div>
  );
}
