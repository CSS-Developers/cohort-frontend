"use client";
import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { I18nProvider, ToastProvider } from "@cohort/ui";
import { ApiRequestError } from "@cohort/api-client";
import messages from "@/messages/en.json";

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            retry: (n, e) => !(e instanceof ApiRequestError && e.status < 500) && n < 2,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );
  React.useEffect(() => {
    try {
      // Same rule as the learner app (§17.3 #6): a saved choice, otherwise the system setting.
      const saved = localStorage.getItem("cohort-admin-theme");
      const dark = saved ? saved === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
      document.documentElement.classList.toggle("dark", dark);
    } catch {
      /* ignore */
    }
  }, []);
  return (
    <QueryClientProvider client={client}>
      <I18nProvider locale="en" messages={messages}>
        <ToastProvider>{children}</ToastProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
}
