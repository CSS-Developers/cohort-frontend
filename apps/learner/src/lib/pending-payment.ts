"use client";
/*
 * The payment a learner is in the middle of, kept for this browser tab so a reload (or the trip
 * to the card page and back) does not lose it. Only the reference is kept: the state always
 * comes from the server, and nothing here can make a payment count as paid (§8.1).
 */
const KEY = "cohort.pendingPayment";

export function rememberPayment(reference: string): void {
  try {
    sessionStorage.setItem(KEY, reference);
  } catch {
    /* storage off: a reload then just shows the plans again */
  }
}

export function pendingPayment(): string | null {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function forgetPayment(reference?: string): void {
  try {
    if (!reference || sessionStorage.getItem(KEY) === reference) sessionStorage.removeItem(KEY);
  } catch {
    /* nothing to forget */
  }
}
