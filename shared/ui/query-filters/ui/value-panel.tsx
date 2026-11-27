"use client";

import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { ReferenceValuePanel } from "../reference/reference-value-panel";
import { DateValuePanel } from "./value-editors/date-value-panel";
import { EnumValuePanel } from "./value-editors/enum-value-panel";
import { BooleanValuePanel } from "./value-editors/boolean-value-panel";
import { ExistsValuePanel } from "./value-editors/exists-value-panel";
import { ScalarValuePanel } from "./value-editors/scalar-value-panel";
import { TimeValuePanel } from "./value-editors/time-value-panel";
import { enumValues } from "../model/enum-values";
import { fieldWidget } from "../model/kind";
import type { FieldConfig, FilterFieldOption, FilterRule } from "../model/types";

export interface ValuePanelProps {
  field: string;
  fieldConfig: FieldConfig | undefined;
  label: string;
  /**
   * Every rule currently filtering this field. One chip can be more than one
   * predicate — a date range is `$gte` + `$lte` over the same field.
   */
  rules: FilterRule[];
  /** Table-supplied enum presentation (label + colored dot) for this field. */
  options?: FilterFieldOption[];
  onBack?: () => void;
  /** An empty array clears the filter for this field. */
  onApply: (rules: FilterRule[]) => void;
  onDone: () => void;
  /**
   * Header text when it differs from the field's own `label` — a linked pair is
   * titled by its primary ("Dispatcher") while the open tab edits "Managing
   * team", whose label still drives the editor's own wording (search hint).
   */
  title?: string;
  /**
   * Rendered under the header, above the editor — the People / Teams tab strip
   * of a linked pair (see `FieldValuePanel`).
   */
  subheader?: ReactNode;
  /** Overrides "this field has a rule" for the Clear button — a linked pair answers for both halves. */
  hasRule?: boolean;
  /** Overrides what Clear does — a linked pair clears both halves. The panel still closes. */
  onClear?: () => void;
}

/**
 * How wide the popover holding {@link ValuePanel} has to be.
 *
 * Every editor fits the standard column except the date one, whose Between
 * mode is a preset list beside two months — that sizes to its content.
 */
export function valuePanelWidthClass(fieldConfig: FieldConfig | undefined): string {
  const widget = fieldWidget(fieldConfig);
  return widget === "date" || widget === "datetime" ? "w-auto" : "w-72";
}

/**
 * Picks the value editor from the field's `kind` — the backend's own widget
 * hint (`text`, `number`, `boolean`, `date`, `datetime`, `time`, `select`,
 * `reference`, `exists`). A kind we don't implement falls back to a text
 * input rather than rendering nothing. Builds the shared header and hands it to
 * the chosen editor; the editors own the actual input + apply logic.
 */
export function ValuePanel({
  field,
  fieldConfig,
  label,
  rules,
  options,
  onBack,
  onApply,
  onDone,
  title,
  subheader,
  hasRule,
  onClear,
}: ValuePanelProps) {
  const widget = fieldWidget(fieldConfig);
  const operators = fieldConfig?.operators ?? [];
  // `fieldWidget` only answers "reference" when `ref` is present, so this is
  // never undefined there — kept as a narrowing, not a check.
  const refConfig = fieldConfig?.ref ?? undefined;

  const header = (
    <>
      <ValuePanelHeader
        label={title ?? label}
        hasRule={hasRule ?? rules.length > 0}
        onBack={onBack}
        onClear={() => {
          if (onClear) onClear();
          else onApply([]);
          onDone();
        }}
      />
      {subheader}
    </>
  );

  const shared = { header, field, rules, onApply, onDone };

  switch (widget) {
    case "reference":
      if (refConfig) {
        return (
          <ReferenceValuePanel
            {...shared}
            refConfig={refConfig}
            operators={operators}
            label={label}
          />
        );
      }
      break;

    case "select":
      return (
        <EnumValuePanel
          {...shared}
          label={label}
          values={enumValues(fieldConfig)}
          multi={operators.includes("$in")}
          options={options}
        />
      );

    case "boolean":
      return <BooleanValuePanel {...shared} options={options} />;

    case "exists":
      return <ExistsValuePanel {...shared} label={label} operators={operators} />;

    case "date":
    case "datetime":
      return <DateValuePanel {...shared} operators={operators} />;

    case "time":
      return <TimeValuePanel {...shared} operators={operators} />;

    default:
      break;
  }

  return (
    <ScalarValuePanel
      {...shared}
      type={widget === "number" ? "number" : fieldConfig?.type}
      operators={operators}
    />
  );
}

interface ValuePanelHeaderProps {
  label: string;
  hasRule: boolean;
  onBack?: () => void;
  onClear: () => void;
}

/** Editor header: optional back arrow · field label · Clear (when a rule exists). */
function ValuePanelHeader({ label, hasRule, onBack, onClear }: ValuePanelHeaderProps) {
  return (
    <div className="flex items-center gap-1 border-b px-2 py-1.5">
      {onBack && (
        <button
          type="button"
          className="rounded-sm p-1 text-muted-foreground hover:bg-foreground/10"
          onClick={onBack}
          aria-label="Back"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
      )}
      <span className="flex-1 text-sm font-medium">{label}</span>
      {hasRule && (
        <button
          type="button"
          className="rounded-sm px-1.5 py-0.5 text-xs text-muted-foreground hover:text-foreground"
          onClick={onClear}
        >
          Clear
        </button>
      )}
    </div>
  );
}
