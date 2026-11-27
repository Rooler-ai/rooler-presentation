"use client";

import { useMemo } from "react";
import { cn } from "@/shared/lib/cn";
import { QueryQuickFilter } from "./query-quick-filter";
import { quickFilterFields, type QuickFilterInclude } from "../model/fields";
import type { LinkedMode } from "../model/linked-fields";
import type { FilterFieldOption, FilterRule, QueryConfig } from "../model/types";

export interface QueryQuickFiltersProps {
  config?: QueryConfig;
  /** The SAME rules array the `QueryFilterPanel` edits — one source of truth. */
  rules: FilterRule[];
  onChange: (rules: FilterRule[]) => void;
  /** Enum presentation (label + dot color) per field, if any. */
  options?: Record<string, FilterFieldOption[]>;
  /**
   * Per-field label overrides. The backend names every field and that name is
   * the default; a board overrides only where its own toolbar needs shorter
   * wording than the panel can afford.
   */
  labels?: Record<string, string>;
  /**
   * Fields to leave out because the board already drives them another way —
   * Loads owns `effective_status` through its tabs, so two controls would fight
   * over one filter.
   */
  exclude?: string[];
  /**
   * Fields the board adds to the backend's list — Maintenance puts Trailer next
   * to Truck. Must be filterable per `query-config`, or it renders nothing.
   */
  include?: QuickFilterInclude[];
  /** How a linked pair (dispatcher / managing team) combines; default `exclusive`. */
  linkedMode?: LinkedMode;
  /** Extra classes for the row wrapper. */
  className?: string;
  /**
   * Extra classes for each control — a board whose design sizes them (Figma
   * 5820:100567's 130px Dropdown-filter).
   */
  itemClassName?: string;
}

/**
 * The toolbar's quick-filter row, straight from `query-config.quick_filters`:
 * the 2–4 controls the backend says matter most for this entity, in its order.
 * Renders nothing until the config loads, or when the entity declares none.
 */
export function QueryQuickFilters({
  config,
  rules,
  onChange,
  options,
  labels,
  exclude,
  include,
  linkedMode,
  className,
  itemClassName,
}: QueryQuickFiltersProps) {
  const fields = useMemo(
    () => quickFilterFields(config, exclude, include),
    [config, exclude, include],
  );
  // Nothing at all — not an empty flex row — when the entity declares no quick
  // filters or the config is still loading, so the toolbar slot stays as it was.
  if (fields.length === 0) return null;

  return (
    <div className={cn("flex items-center gap-2", className)}>
      {fields.map((field) => (
        <QueryQuickFilter
          key={field}
          config={config}
          field={field}
          rules={rules}
          onChange={onChange}
          options={options?.[field]}
          label={labels?.[field]}
          linkedMode={linkedMode}
          className={itemClassName}
        />
      ))}
    </div>
  );
}
