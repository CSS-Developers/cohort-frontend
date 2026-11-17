/** Amounts are integer pesewas everywhere (§8.1); format only for display. */
export const formatGhs = (pesewas: number) => `GHS ${(pesewas / 100).toFixed(2)}`;

export const formatDate = (iso: string | null | undefined, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) =>
  iso ? new Date(iso).toLocaleDateString(undefined, opts) : "—";
