"use client";

import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { Button } from "@/shared/ui/components/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/shared/ui/components/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { cn } from "@/shared/lib/cn";
import { FieldValuePanel } from "./field-value-panel";
import { valuePanelWidthClass } from "./value-panel";
import type { FieldGroup } from "../model/fields";
import { linkedFieldsOf, type LinkedMode } from "../model/linked-fields";
import type { FieldConfig, FilterFieldOption, FilterRule, QueryConfig } from "../model/types";

export interface AddFilterPopoverProps {
  config: QueryConfig | undefined;
  filterable: Record<string, FieldConfig>;
  /** Field list split into `query-config` `group` sections, already ordered. */
  groups: FieldGroup[];
  labelFor: (field: string) => string;
  options?: Record<string, FilterFieldOption[]>;
  rules: FilterRule[];
  /** The whole rule set — an editor may span two fields (a linked pair). */
  onChange: (rules: FilterRule[]) => void;
  linkedMode?: LinkedMode;
}

/**
 * Кнопка «+ Add filter» с двухэкранным поповером: список полей → редактор
 * значения выбранного поля (`ValuePanel`).
 */
export function AddFilterPopover({
  config,
  filterable,
  groups,
  labelFor,
  options,
  rules,
  onChange,
  linkedMode,
}: AddFilterPopoverProps) {
  const [open, setOpen] = useState(false);
  const [activeField, setActiveField] = useState<string | null>(null);

  const close = () => {
    setOpen(false);
    setActiveField(null);
  };

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setActiveField(null);
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 cursor-pointer gap-1.5 px-2 text-muted-foreground"
        >
          <Plus className="h-3.5 w-3.5" />
          Add filter
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className={cn("p-0", activeField ? valuePanelWidthClass(filterable[activeField]) : "w-72")}
      >
        {activeField ? (
          <FieldValuePanel
            config={config}
            field={activeField}
            rules={rules}
            onChange={onChange}
            labelFor={labelFor}
            options={options}
            linkedMode={linkedMode}
            onBack={() => setActiveField(null)}
            onDone={close}
          />
        ) : (
          <FieldCommandList
            groups={groups}
            // A linked pair is listed under its primary, so a rule on the folded
            // half still ticks that one entry.
            activeFields={
              new Set(rules.map((r) => linkedFieldsOf(config, r.field)?.primary ?? r.field))
            }
            labelFor={labelFor}
            onPick={setActiveField}
          />
        )}
      </PopoverContent>
    </Popover>
  );
}

interface FieldCommandListProps {
  groups: FieldGroup[];
  activeFields: Set<string>;
  labelFor: (field: string) => string;
  onPick: (field: string) => void;
}

/**
 * The field picker. Sections come from `query-config`'s `group` — with 50+
 * filterable fields on a board, a flat list is unreadable. A single ungrouped
 * run stays headingless; mixed with real groups it reads as "Other".
 */
function FieldCommandList({ groups, activeFields, labelFor, onPick }: FieldCommandListProps) {
  const named = groups.filter((g) => g.heading !== null).length;

  return (
    <Command>
      <CommandInput placeholder="Filter by…" className="h-9" />
      <CommandList className="max-h-[320px]">
        <CommandEmpty>No fields.</CommandEmpty>
        {groups.map((group) => (
          <CommandGroup
            key={group.heading ?? "__ungrouped"}
            heading={group.heading ?? (named > 0 ? "Other" : undefined)}
          >
            {group.fields.map((name) => (
              // `value` is the field path — it is unique, where two fields in
              // different groups can share a label ("Status", "City") and cmdk
              // keys selection by value. The label is matched via `keywords`.
              <CommandItem
                key={name}
                value={name}
                keywords={[labelFor(name)]}
                onSelect={() => onPick(name)}
              >
                <span className="flex-1">{labelFor(name)}</span>
                {activeFields.has(name) && <Check className="h-3.5 w-3.5 text-muted-foreground" />}
              </CommandItem>
            ))}
          </CommandGroup>
        ))}
      </CommandList>
    </Command>
  );
}
