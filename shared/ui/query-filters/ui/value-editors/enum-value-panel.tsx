"use client";

import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/shared/ui/components/command";
import { TableStatusDot } from "@/shared/ui/table-cells/status-dot";
import { uid } from "../../model/rules";
import { humanize } from "../../model/field";
import type { EnumValue } from "../../model/enum-values";
import type { FilterFieldOption, FilterRule } from "../../model/types";

interface EnumValuePanelProps {
  header: ReactNode;
  field: string;
  label: string;
  values: EnumValue[];
  /** `$in` multi-select (with a Done button) vs `$eq` single-select. */
  multi: boolean;
  /** Optional table-supplied presentation (label + colored dot) per value. */
  options?: FilterFieldOption[];
  rules: FilterRule[];
  onApply: (rules: FilterRule[]) => void;
  onDone: () => void;
}

/** Value editor for `enum` fields — checkbox list of the allowed `values`. */
export function EnumValuePanel({
  header,
  field,
  label,
  values,
  multi,
  options,
  rules,
  onApply,
  onDone,
}: EnumValuePanelProps) {
  const rule = rules[0];
  const optionByValue = new Map(options?.map((o) => [o.value, o]));
  const selected = new Set(
    Array.isArray(rule?.value) ? rule.value : rule?.value ? [rule.value] : [],
  );

  const toggle = (value: string) => {
    if (multi) {
      const next = new Set(selected);
      if (next.has(value)) next.delete(value);
      else next.add(value);
      const arr = [...next];
      onApply(arr.length ? [{ id: rule?.id ?? uid(), field, op: "$in", value: arr }] : []);
    } else {
      onApply([{ id: rule?.id ?? uid(), field, op: "$eq", value }]);
      onDone();
    }
  };

  return (
    <div>
      {header}
      <Command>
        <CommandInput placeholder={`Search ${label.toLowerCase()}…`} className="h-9" />
        <CommandList>
          <CommandEmpty>No values.</CommandEmpty>
          <CommandGroup>
            {values.map(({ value, label: valueLabel }) => {
              const option = optionByValue.get(value);
              // Precedence: the table's own presentation (it owns the colored
              // dot), then the backend's label, then a humanized fallback.
              const text = option?.label ?? valueLabel ?? humanize(value);
              return (
                // `value={text}` so cmdk search matches the readable label; the
                // raw enum `value` is still what we store/apply.
                <CommandItem key={value} value={text} onSelect={() => toggle(value)}>
                  <span
                    className={cn(
                      "flex h-4 w-4 items-center justify-center rounded-sm border",
                      selected.has(value)
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-input",
                    )}
                  >
                    {selected.has(value) && <Check className="h-3 w-3" />}
                  </span>
                  {option?.dotColor && (
                    <TableStatusDot color={option.dotColor} className="shrink-0" />
                  )}
                  <span className="flex-1">{text}</span>
                </CommandItem>
              );
            })}
          </CommandGroup>
        </CommandList>
        {multi && (
          <div className="flex justify-end border-t p-1.5">
            <Button type="button" size="sm" className="h-7" onClick={onDone}>
              Done
            </Button>
          </div>
        )}
      </Command>
    </div>
  );
}
