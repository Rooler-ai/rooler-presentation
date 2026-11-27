"use client";

import { useCallback, useMemo } from "react";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconXClose } from "@/shared/ui/icons";
import { AddFilterPopover } from "./add-filter-popover";
import { FieldValuePanel } from "./field-value-panel";
import { FilterChip } from "./filter-chip";
import { fieldLabel } from "../model/field";
import { groupedFields, orderedFields } from "../model/fields";
import type { LinkedMode } from "../model/linked-fields";
import { replaceField, rulesForField } from "../model/rules";
import type { FilterFieldOption, FilterRule, QueryConfig } from "../model/types";

export interface QueryFilterPanelProps {
  config?: QueryConfig;
  rules: FilterRule[];
  onChange: (rules: FilterRule[]) => void;
  /**
   * Per-field label overrides. `query-config` names every field itself, so this
   * is only for a board that must say something else in its own context.
   */
  labels?: Record<string, string>;
  /**
   * Презентация enum-значений по полю (подпись + цвет точки), берётся из
   * статус-конфигов таблицы. Где задано — список и чип рисуют как в таблице.
   */
  options?: Record<string, FilterFieldOption[]>;
  /**
   * Allowlist полей (в порядке отображения). Пересекается с тем, что реально
   * разрешает `query-config`. Если не задан — показываем все filterable-поля
   * в порядке `query-config.order`, разбитые по `group`.
   */
  fields?: string[];
  /**
   * How a linked pair (dispatcher / managing team) combines: `exclusive` for the
   * AND-composed querykit envelope (default), `union` where the endpoint ORs the
   * two params (live board).
   */
  linkedMode?: LinkedMode;
  /** Управляется тумблером в тулбаре. Когда `false` — панель не рендерится. */
  open: boolean;
  /**
   * Hides the panel from inside it — a × at its right end (the toolbar's
   * toggle still works). The rules stay applied; only the panel goes.
   */
  onClose?: () => void;
}

/**
 * Раскрывающаяся панель фильтров под тулбаром: активные чипы + «+ Add filter».
 * Поля любого типа добавляются через одно command-меню; движок один
 * (`ValuePanel`). Рисует себя из `query-config` — labels, widgets, order and
 * sections all come from the endpoint.
 */
export function QueryFilterPanel({
  config,
  rules,
  onChange,
  labels,
  fields,
  options,
  linkedMode,
  open,
  onClose,
}: QueryFilterPanelProps) {
  const filterable = useMemo(() => config?.filterable ?? {}, [config]);
  const groups = useMemo(
    () => groupedFields(config, orderedFields(config, fields)),
    [config, fields],
  );

  const labelFor = useCallback(
    (field: string) => fieldLabel(filterable[field], field, labels),
    [filterable, labels],
  );

  /** One chip = one field, however many predicates it writes. */
  const applyField = useCallback(
    (field: string, next: FilterRule[]) => onChange(replaceField(rules, field, next)),
    [onChange, rules],
  );

  // Chips are per field, not per rule: a date range is two rules, one chip.
  const activeFields = useMemo(() => [...new Set(rules.map((r) => r.field))], [rules]);

  if (!open) return null;

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 rounded-[12px] border bg-muted/30 p-2">
      {rules.length === 0 && (
        <span className="px-1 text-xs text-muted-foreground">No filters applied.</span>
      )}

      {activeFields.map((field) =>
        config ? (
          <FilterChip
            key={field}
            rules={rulesForField(rules, field)}
            fieldConfig={filterable[field]}
            label={labelFor(field)}
            options={options?.[field]}
            onApply={(next) => applyField(field, next)}
            renderPanel={(close) => (
              <FieldValuePanel
                config={config}
                field={field}
                rules={rules}
                onChange={onChange}
                labelFor={labelFor}
                options={options}
                linkedMode={linkedMode}
                onDone={close}
              />
            )}
          />
        ) : (
          // query-config not loaded yet (cold start) → skeleton chip, so a
          // URL-hydrated filter doesn't flash its raw field/uuid before we know
          // how to render it.
          <Skeleton key={field} className="h-7 w-28 rounded-md" />
        ),
      )}

      <AddFilterPopover
        config={config}
        filterable={filterable}
        groups={groups}
        labelFor={labelFor}
        options={options}
        rules={rules}
        onChange={onChange}
        linkedMode={linkedMode}
      />

      {rules.length > 0 && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-muted-foreground"
          onClick={() => onChange([])}
        >
          Clear
        </Button>
      )}

      {onClose ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Hide filters"
          title="Hide filters"
          className="ms-auto size-7 text-muted-foreground"
          onClick={onClose}
        >
          <IconXClose className="size-4" aria-hidden />
        </Button>
      ) : null}
    </div>
  );
}
