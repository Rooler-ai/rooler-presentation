"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ArrowDownWideNarrow, CheckIcon, ChevronDownIcon } from "lucide-react";

import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Command, CommandEmpty, CommandItem, CommandList } from "@/shared/ui/components/command";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { Input } from "@/shared/ui/components/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";

/** Micro-label above a picker control — the cards carry no full FormLabels. */
export function PickerFieldLabel({ children }: { children: ReactNode }) {
  return <span className="text-[11px] font-medium text-label-secondary">{children}</span>;
}

/** Initial-letter mark standing in for a provider logo (the catalog ships none). */
export function ProviderMark({ label, className }: { label: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-6 shrink-0 items-center justify-center rounded-md bg-label text-[11px] font-semibold uppercase text-surface",
        className,
      )}
    >
      {label.slice(0, 1)}
    </span>
  );
}

export interface CatalogComboboxRow {
  /** Unique across the list; the selected row is matched on it. */
  key: string;
  providerId: string;
  providerLabel: string;
  label: string;
  /** Metric parts, " · "-joined under the label; empty → provider label. */
  detail: string[];
  /** Pinned on top in catalog order. */
  recommended?: boolean;
  /** Sort values per `CatalogSortOption.key`; missing sinks to the end. */
  sort?: Record<string, number | null | undefined>;
  /** Extra text matched by the search box (ids, aliases). */
  searchText?: string;
  mono?: boolean;
}

export interface CatalogSortOption {
  key: string;
  label: string;
  /** Higher is better — sorts descending. */
  desc?: boolean;
}

const ALL = "__all__";
const DEFAULT_SORT = "__default__";

const sortValueOf = (row: CatalogComboboxRow, option: CatalogSortOption): number => {
  const v = row.sort?.[option.key];
  if (v === null || v === undefined || !Number.isFinite(v)) return Number.POSITIVE_INFINITY;
  return option.desc ? -v : v;
};

/**
 * One searchable list over a whole catalog — every provider's entries
 * together, each row carrying its metrics — with a provider filter chip and
 * a metric sort, the way the Vapi dashboard picks models. Selection is by
 * row key; what a pick writes is the caller's business.
 */
export function CatalogCombobox({
  rows,
  providers,
  selectedKey,
  onSelect,
  sortOptions,
  isLoading,
  placeholder = "Select",
  searchPlaceholder = "Search provider models",
  ariaLabel,
  className,
  /** Shown as the trigger's second line when the selected row has no detail. */
  emptyDetail,
}: {
  rows: CatalogComboboxRow[];
  providers: { id: string; label: string }[];
  selectedKey: string | null;
  onSelect: (row: CatalogComboboxRow) => void;
  sortOptions: CatalogSortOption[];
  isLoading?: boolean;
  placeholder?: string;
  searchPlaceholder?: string;
  ariaLabel: string;
  className?: string;
  emptyDetail?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [providerFilter, setProviderFilter] = useState<string>(ALL);
  const [sortKey, setSortKey] = useState<string>(DEFAULT_SORT);

  const selected = rows.find((r) => r.key === selectedKey) ?? null;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = rows.filter(
      (r) =>
        (providerFilter === ALL || r.providerId === providerFilter) &&
        (!q ||
          r.label.toLowerCase().includes(q) ||
          r.providerLabel.toLowerCase().includes(q) ||
          (r.searchText ?? "").toLowerCase().includes(q)),
    );
    const option = sortOptions.find((o) => o.key === sortKey);
    if (!option) {
      // Catalog order, recommended pinned first (stable).
      return [...filtered.filter((r) => r.recommended), ...filtered.filter((r) => !r.recommended)];
    }
    return [...filtered].sort((a, b) => sortValueOf(a, option) - sortValueOf(b, option));
  }, [rows, query, providerFilter, sortKey, sortOptions]);

  return (
    <Popover open={open} onOpenChange={setOpen} modal>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label={ariaLabel}
          disabled={isLoading}
          className={cn(
            "h-auto w-full justify-between px-3 py-2 font-normal shadow-none",
            className,
          )}
        >
          {selected ? (
            <span className="flex min-w-0 items-center gap-2.5">
              <ProviderMark label={selected.providerLabel} />
              <span className="flex min-w-0 flex-col items-start">
                <span
                  className={cn(
                    "truncate text-sm text-label",
                    selected.mono && "font-mono text-xs",
                  )}
                >
                  {selected.label}
                </span>
                <span className="truncate text-xs text-label-tertiary">
                  {selected.detail.length
                    ? selected.detail.join(" · ")
                    : (emptyDetail ?? selected.providerLabel)}
                </span>
              </span>
            </span>
          ) : (
            <span className="text-sm text-label-tertiary">
              {isLoading ? "Loading…" : placeholder}
            </span>
          )}
          <ChevronDownIcon size={16} className="shrink-0 text-label-tertiary" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="flex max-h-[var(--radix-popover-content-available-height)] w-[var(--radix-popper-anchor-width)] min-w-[320px] flex-col overflow-hidden rounded-[10px] border-line p-0"
      >
        <Command shouldFilter={false} className="flex h-auto max-h-none min-h-0 flex-col">
          <div className="flex flex-col gap-2 border-b border-line p-2">
            <div className="flex items-center gap-2">
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                autoFocus
                autoComplete="off"
                className="h-9 rounded-[8px] border-line bg-surface-secondary shadow-none"
                aria-label={searchPlaceholder}
              />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className={cn(
                      "size-9 shrink-0 rounded-[8px] shadow-none",
                      sortKey !== DEFAULT_SORT && "text-primary",
                    )}
                    aria-label="Sort"
                  >
                    <ArrowDownWideNarrow className="size-4" strokeWidth={1.5} />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuRadioGroup value={sortKey} onValueChange={setSortKey}>
                    <DropdownMenuRadioItem value={DEFAULT_SORT}>
                      Catalog order
                    </DropdownMenuRadioItem>
                    {sortOptions.map((o) => (
                      <DropdownMenuRadioItem key={o.key} value={o.key}>
                        {o.label}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <Select value={providerFilter} onValueChange={setProviderFilter}>
              <SelectTrigger
                className="h-7 w-auto gap-1 rounded-full border-line bg-surface-secondary px-2.5 text-xs shadow-none"
                aria-label="Filter by provider"
              >
                <span className="text-label-secondary">Provider:</span>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All</SelectItem>
                {providers.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <CommandList className="max-h-[360px] min-h-0 flex-1 overflow-y-auto overscroll-contain p-1">
            <CommandEmpty>Nothing matches.</CommandEmpty>
            {visible.map((row) => {
              const isSelected = row.key === selectedKey;
              return (
                <CommandItem
                  key={row.key}
                  value={row.key}
                  onSelect={() => {
                    onSelect(row);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex items-center gap-2.5 rounded-[8px] px-2 py-2",
                    isSelected && "bg-surface-secondary",
                  )}
                >
                  <ProviderMark label={row.providerLabel} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span
                      className={cn("truncate text-sm text-label", row.mono && "font-mono text-xs")}
                    >
                      {row.label}
                    </span>
                    <span className="truncate text-xs text-label-tertiary">
                      {row.detail.length ? row.detail.join(" · ") : row.providerLabel}
                    </span>
                  </span>
                  {isSelected ? (
                    <CheckIcon size={16} className="shrink-0 text-primary" aria-hidden />
                  ) : null}
                </CommandItem>
              );
            })}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
