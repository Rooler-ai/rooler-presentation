"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { COMPARISON_OPERATORS, defaultOperator, operatorGlyph } from "../../model/operators";
import { isComparisonType } from "../../model/field";
import { uid } from "../../model/rules";
import type { FilterRule } from "../../model/types";

interface ScalarValuePanelProps {
  header: ReactNode;
  field: string;
  type: string | undefined;
  operators: string[];
  rules: FilterRule[];
  onApply: (rules: FilterRule[]) => void;
  onDone: () => void;
}

/** Value editor for `text` and `number` fields — a plain input, with an
 *  operator row where the field accepts comparisons. Dates and times have
 *  their own editors. */
export function ScalarValuePanel({
  header,
  field,
  type,
  operators,
  rules,
  onApply,
  onDone,
}: ScalarValuePanelProps) {
  const rule = rules[0];
  const comparison = isComparisonType(type);
  const compOps = comparison ? COMPARISON_OPERATORS.filter((o) => operators.includes(o)) : [];

  const initialValue = Array.isArray(rule?.value) ? (rule?.value[0] ?? "") : (rule?.value ?? "");
  const [value, setValue] = useState(String(initialValue));
  const [op, setOp] = useState(rule?.op ?? defaultOperator(type, operators));

  const operatorRow =
    compOps.length > 1 ? (
      <div className="flex gap-1">
        {compOps.map((o) => (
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
    ) : null;

  const apply = () => {
    onApply(value.trim() === "" ? [] : [{ id: rule?.id ?? uid(), field, op, value }]);
    onDone();
  };

  return (
    <div>
      {header}
      <div className="flex flex-col gap-2 p-2">
        {operatorRow}
        <Input
          autoFocus
          className="h-8"
          type={comparison ? "number" : "text"}
          value={value}
          placeholder="Value"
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
