"use client";
import { createClient, createDjangoClient, createHttpTransport, ApiRequestError, type CohortApi, type Transport } from "@cohort/api-client";

export const USE_MOCK = process.env.NEXT_PUBLIC_API_MOCK === "true";

let mockPromise: Promise<Transport> | null = null;
const mockTransport = () => (mockPromise ??= import("@cohort/api-client/mock").then((m) => m.mockTransport));

export const api: CohortApi = USE_MOCK
  ? createClient(async (m, p, o) => (await mockTransport())(m, p, o))
  : createDjangoClient(createHttpTransport(process.env.NEXT_PUBLIC_API_BASE ?? ""));

export function errorMessage(e: unknown, fallback = "Something went wrong. Try again."): string {
  if (e instanceof ApiRequestError) return e.message || fallback;
  return fallback;
}
export function errorField(e: unknown): string | undefined {
  return e instanceof ApiRequestError ? (e.details?.field as string | undefined) : undefined;
}

export function errorCode(e: unknown): string | null {
  return e instanceof ApiRequestError ? e.code : null;
}
