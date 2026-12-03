"use client";
import * as React from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from "lucide-react";
import { EmptyState, Input, Skeleton } from "./primitives";
import { cn } from "./styles";

export interface Column<T> {
  key: string;
  header: string;
  /** Value used for sorting and the text filter. */
  value?: (row: T) => string | number | null | undefined;
  render?: (row: T) => React.ReactNode;
  className?: string;
  /** Hide below this breakpoint to keep admin tables usable on small screens. */
  hideBelow?: "sm" | "md" | "lg";
}

/** Table with sort and filter (§18.4 Data). Dense by design for admin screens (§19.3). */
export function DataTable<T>({
  rows,
  columns,
  rowKey,
  loading,
  emptyTitle = "Nothing here yet",
  filterPlaceholder = "Search",
  onRowClick,
  toolbar,
  selectable,
  selected,
  onSelectedChange,
  caption,
}: {
  rows: T[] | undefined;
  columns: Column<T>[];
  rowKey: (row: T) => string;
  loading?: boolean;
  emptyTitle?: string;
  filterPlaceholder?: string;
  onRowClick?: (row: T) => void;
  toolbar?: React.ReactNode;
  selectable?: boolean;
  selected?: Set<string>;
  onSelectedChange?: (next: Set<string>) => void;
  caption: string;
}) {
  const [q, setQ] = React.useState("");
  const [sort, setSort] = React.useState<{ key: string; dir: 1 | -1 } | null>(null);

  const view = React.useMemo(() => {
    let out = rows ?? [];
    if (q.trim()) {
      const needle = q.trim().toLowerCase();
      out = out.filter((r) =>
        columns.some((c) => String(c.value?.(r) ?? "").toLowerCase().includes(needle)),
      );
    }
    if (sort) {
      const col = columns.find((c) => c.key === sort.key);
      if (col?.value) {
        const get = col.value;
        out = [...out].sort((a, b) => {
          const av = get(a) ?? "";
          const bv = get(b) ?? "";
          return (av < bv ? -1 : av > bv ? 1 : 0) * sort.dir;
        });
      }
    }
    return out;
  }, [rows, q, sort, columns]);

  const hide = { sm: "hidden sm:table-cell", md: "hidden md:table-cell", lg: "hidden lg:table-cell" };
  const allSelected = selectable && view.length > 0 && view.every((r) => selected?.has(rowKey(r)));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" aria-hidden />
          <Input
            aria-label={filterPlaceholder}
            placeholder={filterPlaceholder}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="pl-9"
          />
        </div>
        {toolbar}
      </div>
      <div className="overflow-x-auto rounded-card bg-surface-raised shadow-card">
        <table className="w-full text-left text-small">
          <caption className="sr-only">{caption}</caption>
          <thead className="bg-surface-sunken font-mono text-caption uppercase tracking-[0.08em] text-fg-muted">
            <tr>
              {selectable && (
                <th className="w-10 px-3 py-2">
                  <input
                    type="checkbox"
                    aria-label="Select all"
                    checked={!!allSelected}
                    onChange={() => {
                      const next = new Set(selected);
                      if (allSelected) view.forEach((r) => next.delete(rowKey(r)));
                      else view.forEach((r) => next.add(rowKey(r)));
                      onSelectedChange?.(next);
                    }}
                  />
                </th>
              )}
              {columns.map((c) => {
                const active = sort?.key === c.key;
                return (
                  <th
                    key={c.key}
                    scope="col"
                    aria-sort={active ? (sort!.dir === 1 ? "ascending" : "descending") : undefined}
                    className={cn("px-3 py-2 font-medium", c.hideBelow && hide[c.hideBelow], c.className)}
                  >
                    {c.value ? (
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 hover:text-fg"
                        onClick={() =>
                          setSort((s) => (s?.key === c.key ? { key: c.key, dir: s.dir === 1 ? -1 : 1 } : { key: c.key, dir: 1 }))
                        }
                      >
                        {c.header}
                        {active ? (
                          sort!.dir === 1 ? <ArrowUp className="h-3 w-3" aria-hidden /> : <ArrowDown className="h-3 w-3" aria-hidden />
                        ) : (
                          <ArrowUpDown className="h-3 w-3 opacity-50" aria-hidden />
                        )}
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {loading &&
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="">
                  {selectable && <td className="px-3 py-2" />}
                  {columns.map((c) => (
                    <td key={c.key} className={cn("px-3 py-2", c.hideBelow && hide[c.hideBelow])}>
                      <Skeleton className="h-4 w-full" />
                    </td>
                  ))}
                </tr>
              ))}
            {!loading &&
              view.map((r) => {
                const id = rowKey(r);
                return (
                  <tr
                    key={id}
                    onClick={onRowClick ? (event) => {
                      if (event.target instanceof Element && event.target.closest("a, button, input")) return;
                      onRowClick(r);
                    } : undefined}
                    aria-selected={selectable ? selected?.has(id) ?? false : undefined}
                    className={cn("bg-surface-raised transition-colors even:bg-surface-sunken/60", onRowClick && "cursor-pointer hover:bg-brand-primary/[0.07]", selected?.has(id) && "!bg-brand-primary/[0.12]")}
                  >
                    {selectable && (
                      <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          aria-label={`Select row ${id}`}
                          checked={selected?.has(id) ?? false}
                          onChange={() => {
                            const next = new Set(selected);
                            if (next.has(id)) next.delete(id);
                            else next.add(id);
                            onSelectedChange?.(next);
                          }}
                        />
                      </td>
                    )}
                    {columns.map((c) => (
                      <td key={c.key} className={cn("px-3 py-2 align-middle text-fg", c.hideBelow && hide[c.hideBelow], c.className)}>
                        {c.render ? c.render(r) : String(c.value?.(r) ?? "")}
                      </td>
                    ))}
                  </tr>
                );
              })}
          </tbody>
        </table>
        {!loading && view.length === 0 && <EmptyState title={emptyTitle} />}
      </div>
      {!loading && (
        <p className="text-caption text-fg-muted">
          {view.length} of {rows?.length ?? 0} shown
        </p>
      )}
    </div>
  );
}
