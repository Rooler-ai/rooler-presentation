"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { FieldValuePanel } from "./field-value-panel";
import { valuePanelWidthClass } from "./value-panel";
import { fieldLabel } from "../model/field";
import { dateRangeSummary } from "../model/date";
import { linkedFieldsOf, linkedSelectionCount, type LinkedMode } from "../model/linked-fields";
import { rulesForField } from "../model/rules";
import type { FilterFieldOption, FilterRule, QueryConfig } from "../model/types";

export interface QueryQuickFilterProps {
  config?: QueryConfig;
  /** Field name from `config.filterable` this control edits. */
  field: string;
  /** Defaults to the field's own `query-config` label. */
  label?: string;
  /** The SAME rules array the `QueryFilterPanel` edits — one source of truth. */
  rules: FilterRule[];
  onChange: (rules: FilterRule[]) => void;
  /** Enum presentation (label + dot color) for this field, if any. */
  options?: FilterFieldOption[];
  /** How a linked pair (dispatcher / managing team) combines; default `exclusive`. */
  linkedMode?: LinkedMode;
  className?: string;
}

/**
 * A persistent toolbar quick filter for one high-traffic field: a labelled
 * button with a selected-count badge whose popover is the same `ValuePanel`
 * the chips and "+ Add filter" use — so it edits the same `rules` and stays
 * in lockstep with `QueryFilterPanel` (chip appears/updates as you pick).
 * Renders nothing when the field isn't in `config.filterable`, or when it is the
 * folded half of a linked pair — that half lives under its primary's tabs.
 */
export function QueryQuickFilter({
  config,
  field,
  label,
  rules,
  onChange,
  options,
  linkedMode,
  className,
}: QueryQuickFilterProps) {
  const [open, setOpen] = useState(false);
  const fieldConfig = config?.filterable?.[field];
  const fieldRules = rulesForField(rules, field);
  const pair = linkedFieldsOf(config, field);
  // A range is two rules but one selection — the badge counts what the user
  // picked, not how many predicates it takes to say it. A linked pair counts
  // both halves: it is one filter.
  const count = linkedSelectionCount(config, rules, field);
  const text = fieldLabel(fieldConfig, field, label ? { [field]: label } : undefined);
  // A picked date range reads better on the button than a "1" badge — the
  // window IS the answer, and it is what the user came back to check.
  const summary = dateRangeSummary(fieldConfig, fieldRules);

  if (!fieldConfig) return null;
  if (pair && pair.secondary === field) return null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          aria-label={`Filter by ${text.toLowerCase()}`}
          className={cn(
            "h-9 shrink-0 gap-1.5 rounded-[10px] border-line px-3 font-normal shadow-none",
            open && "bg-accent",
            className,
          )}
        >
          {summary ? (
            <span className="truncate">
              <span className="text-muted-foreground">{text}: </span>
              {summary}
            </span>
          ) : (
            <>
              {text}
              {count > 0 && (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-medium text-primary-foreground">
                  {count}
                </span>
              )}
            </>
          )}
          <ChevronDown className="size-3.5 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className={cn("p-0", valuePanelWidthClass(fieldConfig))}>
        <FieldValuePanel
          config={config}
          field={field}
          rules={rules}
          onChange={onChange}
          labelFor={(name) =>
            name === field ? text : fieldLabel(config?.filterable?.[name], name)
          }
          options={options ? { [field]: options } : undefined}
          linkedMode={linkedMode}
          onDone={() => setOpen(false)}
        />
      </PopoverContent>
    </Popover>
  );
}
