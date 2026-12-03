/*
 * Translation lookup with no React, usable from server components (§21.4).
 * All user-facing text lives in each app's messages/<locale>.json.
 */
export type Messages = { [key: string]: string | Messages };
export type Vars = Record<string, string | number>;

function lookup(messages: Messages, key: string): string | undefined {
  let node: string | Messages | undefined = messages;
  for (const part of key.split(".")) {
    if (typeof node !== "object" || node === null) return undefined;
    node = node[part];
  }
  return typeof node === "string" ? node : undefined;
}

export function translate(messages: Messages, key: string, vars?: Vars): string {
  const raw = lookup(messages, key);
  if (raw === undefined) {
    if (process.env.NODE_ENV !== "production") console.warn(`[i18n] missing key: ${key}`);
    return key;
  }
  return vars ? raw.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`)) : raw;
}
