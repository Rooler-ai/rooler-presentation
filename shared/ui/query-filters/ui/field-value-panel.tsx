"use client";

import { useState } from "react";
import { SegmentedControl } from "@/shared/ui/segmented-control";
import { ValuePanel } from "./value-panel";
import { LINKED_TAB_LABELS, linkedFieldsOf, type LinkedMode } from "../model/linked-fields";
import { replaceField, rulesForField } from "../model/rules";
import type { FilterFieldOption, FilterRule, QueryConfig } from "../model/types";

export interface FieldValuePanelProps {
  config: QueryConfig | undefined;
  /** The field being edited — either half of a linked pair opens the pair. */
  field: string;
  /** EVERY rule on the board, not just this field's: a linked pair edits two fields. */
  rules: FilterRule[];
  onChange: (rules: FilterRule[]) => void;
  labelFor: (field: string) => string;
  /** Enum presentation per field, if any. */
  options?: Record<string, FilterFieldOption[]>;
  /** How a linked pair combines — see {@link LinkedMode}. */
  linkedMode?: LinkedMode;
  onBack?: () => void;
  onDone: () => void;
}

/**
 * The value editor for one filter, as the chip, the quick filter and "+ Add
 * filter" all open it. A plain field gets {@link ValuePanel} as is. A field that
 * is half of a linked pair — dispatcher / managing team — gets the same panel
 * under a People / Teams tab strip, so "who dispatches" is ONE filter, the way
 * the assign control is one control. The tabs only choose which real field the
 * panel edits; the rules stay two ordinary server fields.
 */
export function FieldValuePanel({
  config,
  field,
  rules,
  onChange,
  labelFor,
  options,
  linkedMode = "exclusive",
  onBack,
  onDone,
}: FieldValuePanelProps) {
  const pair = linkedFieldsOf(config, field);

  // Open on the half that already holds a selection; otherwise on the half asked for.
  const [active, setActive] = useState<string>(() => {
    if (!pair) return field;
    if (rulesForField(rules, field).length > 0) return field;
    const other = field === pair.primary ? pair.secondary : pair.primary;
    return rulesForField(rules, other).length > 0 ? other : field;
  });

  if (!pair) {
    return (
      <ValuePanel
        field={field}
        fieldConfig={config?.filterable?.[field]}
        label={labelFor(field)}
        options={options?.[field]}
        rules={rulesForField(rules, field)}
        onBack={onBack}
        onApply={(next) => onChange(replaceField(rules, field, next))}
        onDone={onDone}
      />
    );
  }

  const other = active === pair.primary ? pair.secondary : pair.primary;
  const hasAny =
    rulesForField(rules, pair.primary).length > 0 ||
    rulesForField(rules, pair.secondary).length > 0;

  const apply = (next: FilterRule[]) => {
    let updated = replaceField(rules, active, next);
    // AND-composed boards can never match both halves — a pick here replaces a
    // pick there. Clearing (an empty `next`) leaves the other half alone.
    if (linkedMode === "exclusive" && next.length > 0) updated = replaceField(updated, other, []);
    onChange(updated);
  };

  return (
    <ValuePanel
      // Remount per tab: the editor's search box and list belong to one entity.
      key={active}
      field={active}
      fieldConfig={config?.filterable?.[active]}
      // Titled by its primary ("Dispatcher") whichever tab is open; the editor
      // itself speaks the open tab's language ("Search managing team…").
      title={labelFor(pair.primary)}
      label={labelFor(active)}
      options={options?.[active]}
      rules={rulesForField(rules, active)}
      hasRule={hasAny}
      onBack={onBack}
      onApply={apply}
      onClear={() =>
        onChange(replaceField(replaceField(rules, pair.primary, []), pair.secondary, []))
      }
      onDone={onDone}
      subheader={
        <div className="border-b px-2 py-1.5">
          <SegmentedControl
            size="xs"
            value={active === pair.primary ? "primary" : "secondary"}
            onValueChange={(tab) => setActive(tab === "primary" ? pair.primary : pair.secondary)}
            options={[
              { value: "primary", label: LINKED_TAB_LABELS.primary },
              { value: "secondary", label: LINKED_TAB_LABELS.secondary },
            ]}
            ariaLabel="Filter by people or by teams"
            className="w-full [&>button]:flex-1"
          />
        </div>
      }
    />
  );
}
