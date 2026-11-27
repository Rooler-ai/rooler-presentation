"use client";

import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { uid } from "../../model/rules";
import type { FilterFieldOption, FilterRule } from "../../model/types";

interface BooleanValuePanelProps {
  header: ReactNode;
  field: string;
  rules: FilterRule[];
  onApply: (rules: FilterRule[]) => void;
  onDone: () => void;
  /**
   * Domain wording for the two answers, keyed by `"true"` / `"false"` — an
   * `is_active` flag reads "Active / Inactive", not "True / False". Falls back
   * to True / False for any answer left out.
   */
  options?: FilterFieldOption[];
}

/** Value editor for `boolean` fields — True / False, applied on pick. */
export function BooleanValuePanel({
  header,
  field,
  rules,
  onApply,
  onDone,
  options,
}: BooleanValuePanelProps) {
  const rule = rules[0];
  const labelFor = (value: "true" | "false") =>
    options?.find((o) => o.value === value)?.label ?? (value === "true" ? "True" : "False");
  const current = Array.isArray(rule?.value) ? rule?.value[0] : rule?.value;

  const pick = (value: "true" | "false") => {
    // Re-picking the active answer clears the filter.
    onApply(current === value ? [] : [{ id: rule?.id ?? uid(), field, op: "$eq", value }]);
    onDone();
  };

  return (
    <div>
      {header}
      <div className="p-1">
        {(["true", "false"] as const).map((value) => (
          <button
            key={value}
            type="button"
            className="flex w-full cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent"
            onClick={() => pick(value)}
          >
            <span className="flex-1 text-left">{labelFor(value)}</span>
            {current === value && <Check className="h-3.5 w-3.5 text-muted-foreground" />}
          </button>
        ))}
      </div>
    </div>
  );
}
