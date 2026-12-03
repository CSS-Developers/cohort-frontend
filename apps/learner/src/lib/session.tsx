"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { ApiRequestError, setAccessToken, type AuthResult } from "@cohort/api-client";
import { Skeleton } from "@cohort/ui";
import { api, qk } from "./api";

export function useMe() {
  return useQuery({ queryKey: qk.me, queryFn: api.me, retry: (n, e) => !(e instanceof ApiRequestError && e.status < 500) && n < 2 });
}

/**
 * Screen guard. The API enforces every permission (§2); this only routes:
 * signed-out learners go to the landing page, new learners go to onboarding.
 */
export function RequireSession({ children, allowNotOnboarded = false }: { children: React.ReactNode; allowNotOnboarded?: boolean }) {
  const router = useRouter();
  const me = useMe();
  const unauthenticated = me.error instanceof ApiRequestError && me.error.status === 401;
  const needsOnboarding = !!me.data && !me.data.onboarded && !allowNotOnboarded;

  React.useEffect(() => {
    if (unauthenticated) router.replace("/welcome");
    else if (needsOnboarding) router.replace("/onboarding");
  }, [unauthenticated, needsOnboarding, router]);

  if (me.data && !needsOnboarding) return <>{children}</>;
  // Errors other than 401 (offline, server) still render the app, so cached lessons stay readable.
  if (me.isError && !unauthenticated) return <>{children}</>;
  return (
    <div className="flex min-h-dvh flex-col gap-3 p-6" aria-busy>
      <Skeleton className="h-10 w-48" />
      <Skeleton className="h-32 w-full max-w-content" />
    </div>
  );
}

export function signIn(result: AuthResult, qc: QueryClient) {
  setAccessToken(result.access);
  qc.setQueryData(qk.me, result.user);
}

/** Learner data kept on this device. Cleared on sign-out so the next person on a shared phone or lab PC can't see or send it. */
function clearDeviceData() {
  try {
    for (const k of Object.keys(localStorage)) if (k === "cohort-outbox" || k.startsWith("cohort-draft-")) localStorage.removeItem(k);
  } catch {
    /* storage blocked */
  }
  navigator.serviceWorker?.controller?.postMessage({ type: "CLEAR_USER_DATA" });
}

export function useSignOut() {
  const qc = useQueryClient();
  const router = useRouter();
  return React.useCallback(async () => {
    await api.logout().catch(() => {});
    setAccessToken(null);
    clearDeviceData();
    qc.clear();
    router.replace("/welcome");
  }, [qc, router]);
}
