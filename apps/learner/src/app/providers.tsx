"use client";
import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { I18nProvider, ToastProvider } from "@cohort/ui";
import messages from "@/messages/en.json";
import { PrefsProvider } from "@/lib/prefs";
import { flushOutbox } from "@/lib/outbox";
import { ApiRequestError } from "@cohort/api-client";

function makeClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 24 * 60 * 60_000,
        // Retry network blips, never retry 4xx (permission, validation, locked).
        retry: (count, err) => !(err instanceof ApiRequestError && err.status < 500) && count < 2,
        refetchOnWindowFocus: false,
        networkMode: "offlineFirst",
      },
      mutations: { networkMode: "offlineFirst" },
    },
  });
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = React.useState(makeClient);

  React.useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const onOnline = () => {
      void flushOutbox().then((n) => {
        if (n > 0) void client.invalidateQueries();
      });
    };
    onOnline();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [client]);

  return (
    <QueryClientProvider client={client}>
      <I18nProvider locale="en" messages={messages}>
        <PrefsProvider>
          <ToastProvider>{children}</ToastProvider>
        </PrefsProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
}
