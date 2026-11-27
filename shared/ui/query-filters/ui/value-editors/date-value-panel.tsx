"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Calendar } from "@/shared/ui/components/calendar";
import {
  COMPARISON_OPERATORS,
  RANGE_FROM_OPERATOR,
  RANGE_TO_OPERATOR,
  operatorGlyph,
  supportsRange,
} from "../../model/operators";
import { DATE_PRESETS, type DatePreset } from "../../model/date-presets";
import { dateSelection, parseIsoDate, toIsoDate } from "../../model/date";
import { uid } from "../../model/rules";
import type { FilterRule } from "../../model/types";

interface DateValuePanelProps {
  header: ReactNode;
  field: string;
  operators: string[];
  /** Every rule currently filtering this field (a range is two). */
  rules: FilterRule[];
  onApply: (rules: FilterRule[]) => void;
  onDone: () => void;
}

/** The two modes the calendar runs in: a single comparison, or a bounded range. */
type Mode = "single" | "range";

const dateOf = (rule: FilterRule | undefined) =>
  rule ? parseIsoDate(Array.isArray(rule.value) ? (rule.value[0] ?? "") : rule.value) : undefined;

/**
 * Value editor for `date` and `datetime` fields.
 *
 * Two modes behind one calendar. **Between** is the default whenever the field
 * accepts both bounds, because that is what a date filter is normally for
 * ("pickups this week") and the wire format for it is one field carrying
 * `$gte` + `$lte` — two rules, one chip. It opens on the shape people reach
 * for most: named windows down the side, two months to click through.
 * **On/before/after** keeps a single comparison for the narrower asks.
 *
 * A date-only value is what the backend wants for both kinds: on a `datetime`
 * field it reads as the whole day.
 */
export function DateValuePanel({
  header,
  field,
  operators,
  rules,
  onApply,
  onDone,
}: DateValuePanelProps) {
  const rangeable = supportsRange(operators);
  const { isRange, from, to, single } = dateSelection(rules);

  const [mode, setMode] = useState<Mode>(
    rangeable && (isRange || rules.length === 0) ? "range" : "single",
  );
  const [op, setOp] = useState(
    single?.op ?? (operators.includes("$eq") ? "$eq" : (operators[0] ?? "$eq")),
  );
  const [range, setRange] = useState<{ from?: Date; to?: Date }>({
    from: dateOf(from),
    to: dateOf(to),
  });
  /**
   * Click step within this popover session: 0 anchors the start on the next
   * click, 1 completes the range. Driving selection by hand rather than
   * through react-day-picker's own range mode is what makes two clicks mean
   * two clicks — left to itself it completes a one-day range on the first
   * click and the popover shuts before a real window can be picked.
   */
  const [step, setStep] = useState<0 | 1>(0);

  const comparisonOps = COMPARISON_OPERATORS.filter((o) => operators.includes(o));

  const applyRange = (next: { from: Date; to: Date }) => {
    setRange(next);
    onApply([
      { id: from?.id ?? uid(), field, op: RANGE_FROM_OPERATOR, value: toIsoDate(next.from) },
      { id: to?.id ?? uid(), field, op: RANGE_TO_OPERATOR, value: toIsoDate(next.to) },
    ]);
    onDone();
  };

  const handlePreset = (preset: DatePreset) => applyRange(preset.range());

  const handleDayClick = (day: Date) => {
    if (step === 0 || !range.from) {
      setRange({ from: day, to: undefined });
      setStep(1);
      return;
    }
    const [a, b] = day < range.from ? [day, range.from] : [range.from, day];
    setStep(0);
    applyRange({ from: a, to: b });
  };

  return (
    <div>
      {header}
      <div className="flex flex-col gap-2 p-2">
        {rangeable && (
          <div className="flex gap-1">
            <ModeTab active={mode === "range"} onClick={() => setMode("range")}>
              Between
            </ModeTab>
            <ModeTab active={mode === "single"} onClick={() => setMode("single")}>
              On / before / after
            </ModeTab>
          </div>
        )}

        {mode === "single" && comparisonOps.length > 1 && (
          <div className="flex gap-1">
            {comparisonOps.map((o) => (
              <button
                key={o}
                type="button"
                className={cn(
                  "h-7 min-w-7 cursor-pointer rounded-sm border px-1.5 text-sm",
                  op === o
                    ? "border-primary bg-primary/10 text-foreground"
                    : "border-input text-muted-foreground hover:bg-accent",
                )}
                onClick={() => setOp(o)}
              >
                {operatorGlyph(o)}
              </button>
            ))}
          </div>
        )}

        {mode === "range" ? (
          <div className="flex flex-col sm:flex-row">
            <div className="flex shrink-0 flex-col gap-0.5 border-b border-line pr-2 pb-2 sm:border-r sm:border-b-0 sm:pb-0">
              {DATE_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  className="cursor-pointer rounded-md px-3 py-1.5 text-left text-sm whitespace-nowrap text-label transition-colors hover:bg-surface-secondary"
                  onClick={() => handlePreset(preset)}
                >
                  {preset.label}
                </button>
              ))}
              <button
                type="button"
                className="cursor-pointer rounded-md px-3 py-1.5 text-left text-sm whitespace-nowrap text-label-secondary transition-colors hover:bg-surface-secondary"
                onClick={() => {
                  onApply([]);
                  onDone();
                }}
              >
                Reset
              </button>
            </div>

            <div className="flex flex-col gap-1 pl-2">
              <Calendar
                mode="range"
                numberOfMonths={2}
                selected={range.from ? { from: range.from, to: range.to } : undefined}
                onSelect={() => {
                  /* handled in onDayClick — see `step` */
                }}
                onDayClick={handleDayClick}
                captionLayout="dropdown"
                defaultMonth={range.from ?? undefined}
                startMonth={new Date(2000, 0)}
                endMonth={new Date(2100, 11)}
                showOutsideDays={false}
                className="p-0"
                autoFocus
              />
              {range.from && !range.to && (
                <p className="px-1 pb-1 text-xs text-muted-foreground">Pick the end date.</p>
              )}
            </div>
          </div>
        ) : (
          <Calendar
            mode="single"
            selected={dateOf(single)}
            onSelect={(date) => {
              onApply(date ? [{ id: single?.id ?? uid(), field, op, value: toIsoDate(date) }] : []);
              onDone();
            }}
            captionLayout="dropdown"
            defaultMonth={dateOf(single) ?? undefined}
            startMonth={new Date(2000, 0)}
            endMonth={new Date(2100, 11)}
            autoFocus
          />
        )}
      </div>
    </div>
  );
}

function ModeTab({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className={cn(
        "h-7 flex-1 cursor-pointer px-2 text-xs font-normal",
        active ? "bg-accent text-foreground" : "text-muted-foreground",
      )}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}
