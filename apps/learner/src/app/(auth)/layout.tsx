import Link from "next/link";
import { Kobi } from "@cohort/ui";
import { translate } from "@cohort/ui/server";
import messages from "@/messages/en.json";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-dots flex min-h-dvh flex-col">
      <header className="border-b-2 border-ink bg-surface-raised">
        <div className="mx-auto flex h-14 max-w-content items-center px-4">
          <Link href="/welcome" className="flex min-h-touch items-center gap-2 text-body font-semibold">
            <Kobi size={30} decorative essential idle={false} />
            {translate(messages, "shell.appName")}
          </Link>
        </div>
      </header>
      {/* my-auto centres short forms on the screen and still lets long ones scroll from the top. */}
      <main id="main" className="flex flex-1 flex-col px-4 py-6 sm:py-10">
        <div className="mx-auto my-auto w-full max-w-[440px]">{children}</div>
      </main>
    </div>
  );
}
