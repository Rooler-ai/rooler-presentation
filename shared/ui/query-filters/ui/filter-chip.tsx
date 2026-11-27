"use client";

import { useState, type ReactNode } from "react";
import { CalendarDays, Clock, Hash, Link2, Link2Off, ToggleLeft, Type, X } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { TableStatusDot } from "@/shared/ui/table-cells/status-dot";
import {
  NO_VALUE_OPERATORS,
  RANGE_FROM_OPERATOR,
  RANGE_TO_OPERATOR,
  operatorGlyph,
} from "../model/operators";
import { humanize } from "../model/field";
import { enumValues } from "../model/enum-values";
import { fieldWidget, type FilterWidget } from "../model/kind";
import { useEntityLabels } from "../reference/use-entity-search";
import { valuePanelWidthClass } from "./value-panel";
import type { FieldConfig, FilterFieldOption, FilterRule } from "../model/types";

function WidgetIcon({ widget, className }: { widget: FilterWidget; className?: string }) {
  if (widget === "number") return <Hash className={className} />;
  if (widget === "date" || widget === "datetime") return <CalendarDays className={className} />;
  if (widget === "time") return <Clock className={className} />;
  if (widget === "reference") return <Link2 className={className} />;
  if (widget === "exists") return <Link2Off className={className} />;
  if (widget === "boolean") return <ToggleLeft className={className} />;
  return <Type className={className} />;
}

/** Compact summary of selected display values: first two + `+N`. */
function summarize(values: string[]): string {
  const head = values.slice(0, 2).join(", ");
  const extra = values.length - 2;
  return extra > 0 ? `${head} +${extra}` : head;
}

/** One stored value as shown in the chip — table label, then the backend's own
 *  enum label, then humanized / title-cased boolean / raw. */
function formatValue(
  value: string,
  widget: FilterWidget,
  optionByValue: Map<string, FilterFieldOption>,
  enumLabels: Map<string, string>,
): string {
  const option = optionByValue.get(value);
  if (option) return option.label;
  if (widget === "select") return enumLabels.get(value) ?? humanize(value);
  if (value === "true") return "True";
  if (value === "false") return "False";
  return value;
}

export interface FilterChipProps {
  /** Every rule on this field — a range is two, one chip. */
  rules: FilterRule[];
  fieldConfig: FieldConfig | undefined;
  label: string;
  /** Table-supplied enum presentation (label + colored dot) for this field. */
  options?: FilterFieldOption[];
  onApply: (rules: FilterRule[]) => void;
  /**
   * The editor the chip opens. The panel owns it because one editor may span
   * two fields (a linked pair), which a single chip cannot express.
   */
  renderPanel: (close: () => void) => ReactNode;
}

/**
 * Сегментный чип активного фильтра: иконка типа · поле · значение · крестик.
 * Клик по телу открывает редактирование (`ValuePanel`), крестик снимает фильтр.
 */
export function FilterChip({
  rules,
  fieldConfig,
  label,
  options,
  onApply,
  renderPanel,
}: FilterChipProps) {
  const [open, setOpen] = useState(false);
  const widget = fieldWidget(fieldConfig);
  const isReference = widget === "reference";

  // Reference filters store uuids — resolve them to names for display. The hook
  // is a no-op (disabled) for non-reference fields.
  // `$isnull` / `$isnotnull` carry no value — including their empty string
  // would fire a resolve request for "" and leave the chip on a skeleton
  // instead of reading "is empty".
  const ids = isReference
    ? rules
        .filter((r) => !NO_VALUE_OPERATORS.has(r.op))
        .flatMap((r) => (Array.isArray(r.value) ? r.value : [r.value]))
    : [];
  const { labelOf, isLoading } = useEntityLabels(
    isReference ? (fieldConfig?.ref ?? undefined) : undefined,
    ids,
  );

  const optionByValue = new Map(options?.map((o) => [o.value, o]));
  const enumLabels = new Map(
    enumValues(fieldConfig)
      .filter((v): v is { value: string; label: string } => Boolean(v.label))
      .map((v) => [v.value, v.label]),
  );

  const from = rules.find((r) => r.op === RANGE_FROM_OPERATOR);
  const to = rules.find((r) => r.op === RANGE_TO_OPERATOR);
  const isRange = rules.length > 1 && Boolean(from) && Boolean(to);
  const single = rules[0];

  // Cold start (filter hydrated from a URL, never picked) → labels still
  // resolving. Show a skeleton in the value slot rather than the raw uuid.
  const labels = ids.map(labelOf);
  const isResolving = isReference && isLoading && labels.some((l) => l === undefined);

  // The operator only earns a slot when the value alone is ambiguous: a range
  // reads as "a — b", a no-value operator reads as its own label.
  const noValueOp = single && NO_VALUE_OPERATORS.has(single.op) ? single.op : undefined;
  const comparable =
    widget === "number" || widget === "date" || widget === "datetime" || widget === "time";
  const opGlyph =
    !isRange &&
    !noValueOp &&
    comparable &&
    rules.length === 1 &&
    single &&
    !Array.isArray(single.value)
      ? operatorGlyph(single.op)
      : undefined;

  let valueText: string;
  if (noValueOp) {
    valueText = operatorGlyph(noValueOp);
  } else if (isRange) {
    const fromText = Array.isArray(from?.value) ? (from?.value[0] ?? "") : (from?.value ?? "");
    const toText = Array.isArray(to?.value) ? (to?.value[0] ?? "") : (to?.value ?? "");
    valueText = `${fromText} — ${toText}`;
  } else if (isReference) {
    valueText = summarize(labels.map((l, i) => l ?? ids[i] ?? ""));
  } else {
    const values = rules.flatMap((r) => (Array.isArray(r.value) ? r.value : [r.value]));
    valueText = summarize(values.map((v) => formatValue(v, widget, optionByValue, enumLabels)));
  }

  // Single selected enum value with a colour → mirror the table's status dot.
  const soleValue =
    !isReference && rules.length === 1 && !Array.isArray(single?.value) ? single?.value : undefined;
  const dotColor = soleValue ? optionByValue.get(soleValue)?.dotColor : undefined;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <div className="inline-flex h-7 items-center overflow-hidden rounded-md border border-primary/50 bg-primary/5 text-sm">
        <PopoverTrigger asChild>
          <button
            type="button"
            className="flex h-full cursor-pointer items-center gap-1.5 pr-2 pl-2 hover:bg-primary/10"
          >
            <WidgetIcon widget={widget} className="h-3.5 w-3.5 text-primary/70" />
            <span className="text-xs font-medium">{label}</span>
            {opGlyph && <span className="text-primary/80">{opGlyph}</span>}
            <span className="flex max-w-[180px] items-center gap-1.5 truncate border-l border-primary/30 pl-2 text-xs font-medium text-primary">
              {isResolving ? (
                <Skeleton className="h-3 w-16 rounded-sm bg-primary/20" />
              ) : (
                <>
                  {dotColor && <TableStatusDot color={dotColor} className="shrink-0" />}
                  <span className="truncate">{valueText}</span>
                </>
              )}
            </span>
          </button>
        </PopoverTrigger>
        <button
          type="button"
          aria-label="Remove filter"
          className="flex h-full cursor-pointer items-center border-l border-primary/30 px-1.5 text-primary/70 hover:bg-primary/10 hover:text-primary"
          onClick={() => onApply([])}
        >
          <X className="h-3 w-3" />
        </button>
      </div>
      <PopoverContent align="start" className={cn("p-0", valuePanelWidthClass(fieldConfig))}>
        {renderPanel(() => setOpen(false))}
      </PopoverContent>
    </Popover>
  );
}
