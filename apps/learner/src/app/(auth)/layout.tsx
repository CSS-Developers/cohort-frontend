import { SiteNav } from "@/components/shell/site-chrome";
import { AuthIntro } from "@/components/auth/auth-intro";

/*
 * Sign-in pages as a split screen: a full-height brand panel on the left (headline, Kobi, a peek at
 * the app) and the form centred in the right half. Phones get the headline above the form.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col lg:grid lg:grid-cols-2">
      <AuthIntro />
      <div className="flex min-h-dvh flex-col">
        <div className="lg:hidden">
          <SiteNav links={false} />
        </div>
        <main id="main" className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8 lg:px-12">
          <div className="w-full max-w-[460px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
