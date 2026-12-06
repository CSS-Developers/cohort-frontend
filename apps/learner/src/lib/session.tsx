"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { ApiRequestError, setAccessToken, type AuthResult } from "@cohort/api-client";
import { Skeleton, SkeletonPage } from "@cohort/ui";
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
    if (unauthenticated) {
      // The session ended (expired or revoked), not only a sign-out: cached lessons and pages
      // belong to that learner, so the next person on a shared device must not read them offline.
      clearCachedPages();
      router.replace("/welcome");
    }
    else if (needsOnboarding) router.replace("/onboarding");
  }, [unauthenticated, needsOnboarding, router]);

  if (me.data && !needsOnboarding) return <>{children}</>;
  // Errors other than 401 (offline, server) still render the app, so cached lessons stay readable.
  if (me.isError && !unauthenticated) return <>{children}</>;
  return (
    <div className="flex min-h-dvh flex-col" aria-busy>
      <div className="flex h-14 items-center gap-3 bg-surface-raised px-5"><Skeleton className="h-6 w-24" /><Skeleton className="ml-auto h-8 w-28" /><Skeleton className="h-9 w-9 rounded-pill" /></div>
      <div className="flex flex-1">
        <div className="hidden w-[216px] shrink-0 flex-col gap-2 bg-surface-raised px-3 py-5 md:flex">
          {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-10 rounded-input" />)}
        </div>
        <div className="flex-1 px-4 pt-7 md:px-8"><SkeletonPage cards={3} /></div>
      </div>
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
  clearCachedPages();
}

function clearCachedPages() {
  if (typeof navigator !== "undefined") navigator.serviceWorker?.controller?.postMessage({ type: "CLEAR_USER_DATA" });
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
