"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { COMPARISON_OPERATORS, operatorGlyph } from "../../model/operators";
import { uid } from "../../model/rules";
import type { FilterRule } from "../../model/types";

interface TimeValuePanelProps {
  header: ReactNode;
  field: string;
  operators: string[];
  rules: FilterRule[];
  onApply: (rules: FilterRule[]) => void;
  onDone: () => void;
}

/**
 * Value editor for `time` fields — a native time input plus the comparison row
 * ("dispatched before 06:00"). The browser hands back `HH:mm`, which is the
 * shape the backend takes.
 */
export function TimeValuePanel({
  header,
  field,
  operators,
  rules,
  onApply,
  onDone,
}: TimeValuePanelProps) {
  const rule = rules[0];
  const initial = Array.isArray(rule?.value) ? (rule?.value[0] ?? "") : (rule?.value ?? "");
  const [value, setValue] = useState(String(initial));
  const [op, setOp] = useState(
    rule?.op ?? (operators.includes("$eq") ? "$eq" : (operators[0] ?? "$eq")),
  );

  const comparisonOps = COMPARISON_OPERATORS.filter((o) => operators.includes(o));

  const apply = () => {
    onApply(value ? [{ id: rule?.id ?? uid(), field, op, value }] : []);
    onDone();
  };

  return (
    <div>
      {header}
      <div className="flex flex-col gap-2 p-2">
        {comparisonOps.length > 1 && (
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
        <Input
          autoFocus
          type="time"
          className="h-8"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              apply();
            }
          }}
        />
        <div className="flex justify-end">
          <Button type="button" size="sm" className="h-7" onClick={apply}>
            Apply
          </Button>
        </div>
      </div>
    </div>
  );
}
