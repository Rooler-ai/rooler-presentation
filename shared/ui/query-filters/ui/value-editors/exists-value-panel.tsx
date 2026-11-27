"use client";

import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { Command, CommandGroup, CommandItem, CommandList } from "@/shared/ui/components/command";
import { uid } from "../../model/rules";
import type { FilterRule } from "../../model/types";

interface ExistsValuePanelProps {
  header: ReactNode;
  field: string;
  /** Field label, read into the choices ("Has a trailer" / "Has no trailer"). */
  label: string;
  operators: string[];
  rules: FilterRule[];
  onApply: (rules: FilterRule[]) => void;
  onDone: () => void;
}

/**
 * Value editor for `exists` fields (a `relationship` the backend only lets you
 * test for presence). There is nothing to type: the operator *is* the answer —
 * `$isnotnull` for "has one", `$isnull` for "has none".
 */
export function ExistsValuePanel({
  header,
  field,
  label,
  operators,
  rules,
  onApply,
  onDone,
}: ExistsValuePanelProps) {
  const rule = rules[0];
  const noun = label.toLowerCase();
  const choices = [
    { op: "$isnotnull", text: `Has ${noun}` },
    { op: "$isnull", text: `Has no ${noun}` },
  ].filter((choice) => operators.includes(choice.op));

  return (
    <div>
      {header}
      <Command>
        <CommandList>
          <CommandGroup>
            {choices.map((choice) => {
              const selected = rule?.op === choice.op;
              return (
                <CommandItem
                  key={choice.op}
                  value={choice.text}
                  onSelect={() => {
                    // Same choice again clears it — the popover has no other
                    // way back to "no filter on this field".
                    onApply(
                      selected ? [] : [{ id: rule?.id ?? uid(), field, op: choice.op, value: "" }],
                    );
                    onDone();
                  }}
                >
                  <span
                    className={cn(
                      "flex h-4 w-4 items-center justify-center rounded-sm border",
                      selected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-input",
                    )}
                  >
                    {selected && <Check className="h-3 w-3" />}
                  </span>
                  <span className="flex-1">{choice.text}</span>
                </CommandItem>
              );
            })}
          </CommandGroup>
        </CommandList>
      </Command>
    </div>
  );
}
