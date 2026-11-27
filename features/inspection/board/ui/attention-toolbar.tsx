"use client";

import type { AttentionPageMeta } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { PillTabs, SearchField, toolbarIconButtonClass, type PillTabItem } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { QueryFilterButton, type FilterRule, type QueryConfig } from "@/shared/ui/query-filters";

import {
  ATTENTION_KIND_CHIPS,
  allKindsCount,
  kindCount,
  type AttentionKindFilter,
} from "../lib/attention-params";

/** Kinds that only matter while they hold cards — no chip at zero. */
const OPTIONAL_KINDS = new Set(["pay_decision", "bonus_conflict"]);

export interface AttentionToolbarProps {
  kind: AttentionKindFilter;
  onKindChange: (kind: AttentionKindFilter) => void;
  overdue: boolean;
  onOverdueChange: (on: boolean) => void;
  search: string;
  onSearchChange: (value: string) => void;
  /** The current page's meta — the chips' numbers (`counts_by_kind` ignore the kind chip). */
  meta: Pick<AttentionPageMeta, "counts_by_kind" | "overdue"> | undefined;
  queryConfig: QueryConfig | undefined;
  isConfigLoading: boolean;
  rules: readonly FilterRule[];
  filtersOpen: boolean;
  onFiltersOpenChange: (open: boolean) => void;
}

/**
 * The "Needs attention" panel's toolbar (BAC-508): the filter toggle, the kind
 * chips with their counts (All · Needs a person · Only on FMCSA · Not our truck
 * · Fix and sign — the pay kinds only while they hold cards), the Overdue
 * toggle, and the search box on the right — the Inspections tab's words.
 */
export function AttentionToolbar({
  kind,
  onKindChange,
  overdue,
  onOverdueChange,
  search,
  onSearchChange,
  meta,
  queryConfig,
  isConfigLoading,
  rules,
  filtersOpen,
  onFiltersOpenChange,
}: AttentionToolbarProps) {
  const chips: PillTabItem<AttentionKindFilter>[] = [
    { value: "all", label: "All", count: allKindsCount(meta) },
    ...ATTENTION_KIND_CHIPS.flatMap((chip) => {
      const count = kindCount(meta, chip.value);
      if (OPTIONAL_KINDS.has(chip.value) && !count && kind !== chip.value) return [];
      return [{ value: chip.value, label: chip.label, count }];
    }),
  ];

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <QueryFilterButton
          config={queryConfig}
          isLoading={isConfigLoading}
          activeCount={rules.filter((rule) => rule.field !== "kind").length}
          open={filtersOpen}
          onOpenChange={onFiltersOpenChange}
          className={toolbarIconButtonClass}
        />
        <PillTabs items={chips} value={kind} onChange={onKindChange} layoutId="attention-kind" />
        <Button
          type="button"
          variant="outline"
          aria-pressed={overdue}
          onClick={() => onOverdueChange(!overdue)}
          className={cn(
            "h-9 gap-1.5 rounded-[10px] border-line px-3 shadow-none",
            overdue &&
              "border-accent-red/40 bg-accent-red/10 text-accent-red hover:bg-accent-red/15",
          )}
        >
          Overdue
          {meta?.overdue !== undefined ? (
            <span className="text-xs tabular-nums opacity-80">{meta.overdue}</span>
          ) : null}
        </Button>
      </div>
      <SearchField
        value={search}
        onChange={onSearchChange}
        aria-label="Search what needs attention"
        placeholder="Report number, place, driver, truck or trailer"
        className="w-60"
      />
    </div>
  );
}
