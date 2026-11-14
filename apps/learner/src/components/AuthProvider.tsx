"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  ApiError,
  SESSION_EXPIRED_EVENT,
  authApi,
  clearAccessToken,
  isApiBaseConfigured,
  storeAccessToken,
  type Learner,
} from "../lib/api";

type AuthStatus = "loading" | "authenticated" | "anonymous";
type AuthMode = "live" | "demo" | "offline";

const USER_CACHE_KEY = "cohort_user";

const demoLearner: Learner = {
  id: "demo-learner",
  email: "ama@example.com",
  phone: "+233200000000",
  name: "Ama Mensah",
  timezone: "Africa/Accra",
  status: "active",
  email_verified: true,
  phone_verified: true,
  two_factor_enabled: false,
  roles: [{ role: "learner", scope: {} }],
};

type LoginOutcome = { status: "done" } | { status: "mfa"; mfaToken: string };

type AuthContextValue = {
  status: AuthStatus;
  mode: AuthMode;
  user: Learner | null;
  displayName: string;
  firstName: string;
  initials: string;
  login: (identifier: string, password: string) => Promise<LoginOutcome>;
  completeTwoFactor: (mfaToken: string, code: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateProfile: (input: { name?: string; timezone?: string }) => Promise<Learner>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function cacheUser(user: Learner | null) {
  if (typeof window === "undefined") return;
  if (user) window.localStorage.setItem(USER_CACHE_KEY, JSON.stringify(user));
  else window.localStorage.removeItem(USER_CACHE_KEY);
}

function readCachedUser(): Learner | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(USER_CACHE_KEY);
    return raw ? (JSON.parse(raw) as Learner) : null;
  } catch {
    return null;
  }
}

export function initialsOf(name: string) {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part[0]?.toUpperCase() ?? "")
      .join("") || "C"
  );
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [mode, setMode] = useState<AuthMode>(isApiBaseConfigured() ? "live" : "demo");
  const [user, setUser] = useState<Learner | null>(null);

  const applyUser = useCallback((next: Learner | null) => {
    setUser(next);
    cacheUser(next);
  }, []);

  const loadMe = useCallback(async () => {
    if (!isApiBaseConfigured()) {
      setMode("demo");
      setStatus("authenticated");
      applyUser(demoLearner);
      return;
    }
    try {
      const me = await authApi.me();
      setMode("live");
      setStatus("authenticated");
      applyUser(me);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setMode("live");
        setStatus("anonymous");
        applyUser(null);
        return;
      }
      setMode("offline");
      setStatus("authenticated");
      applyUser(readCachedUser() ?? demoLearner);
    }
  }, [applyUser]);

  useEffect(() => {
    const cached = readCachedUser();
    if (cached) setUser(cached);
    void loadMe();
  }, [loadMe]);

  useEffect(() => {
    function onExpired() {
      setStatus("anonymous");
      applyUser(null);
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, [applyUser]);

  const login = useCallback(
    async (identifier: string, password: string): Promise<LoginOutcome> => {
      if (!isApiBaseConfigured()) {
        setMode("demo");
        applyUser(demoLearner);
        setStatus("authenticated");
        return { status: "done" };
      }
      const result = await authApi.login(identifier, password);
      if ("mfa_required" in result) return { status: "mfa", mfaToken: result.mfa_token };
      storeAccessToken(result.access);
      const me = await authApi.me();
      setMode("live");
      setStatus("authenticated");
      applyUser(me);
      return { status: "done" };
    },
    [applyUser],
  );

  const completeTwoFactor = useCallback(
    async (mfaToken: string, code: string) => {
      const result = await authApi.loginTwoFactor(mfaToken, code);
      storeAccessToken(result.access);
      const me = await authApi.me();
      setMode("live");
      setStatus("authenticated");
      applyUser(me);
    },
    [applyUser],
  );

  const logout = useCallback(async () => {
    if (isApiBaseConfigured() && mode === "live") {
      await authApi.logout().catch(() => undefined);
    }
    clearAccessToken();
    applyUser(null);
    setStatus("anonymous");
    router.push("/login");
  }, [applyUser, mode, router]);

  const refreshUser = useCallback(async () => {
    await loadMe();
  }, [loadMe]);

  const updateProfile = useCallback(
    async (input: { name?: string; timezone?: string }) => {
      if (mode !== "live") {
        const next = { ...(user ?? demoLearner), ...input };
        applyUser(next);
        return next;
      }
      const next = await authApi.updateMe(input);
      applyUser(next);
      return next;
    },
    [applyUser, mode, user],
  );

  const value = useMemo<AuthContextValue>(() => {
    const name = user?.name?.trim() || "Learner";
    return {
      status,
      mode,
      user,
      displayName: name,
      firstName: name.split(" ")[0],
      initials: initialsOf(name),
      login,
      completeTwoFactor,
      logout,
      refreshUser,
      updateProfile,
    };
  }, [completeTwoFactor, login, logout, mode, refreshUser, status, updateProfile, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}

export function useOptionalAuth() {
  return useContext(AuthContext);
}
