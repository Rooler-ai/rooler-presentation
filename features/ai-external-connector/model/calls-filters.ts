import type { FilterRule, QueryConfig } from "@/shared/ui/query-filters";
import { rulesToFiltersParam } from "@/shared/ui/query-filters";
import type { SortFieldMap } from "@/shared/ui/data-grid-table/server-sorting";

import { EXTERNAL_CALL_OUTCOMES } from "./calls";

/**
 * The Activity log's filters (spec §3.4). The spec fixes the four controls, and
 * one of them — Type — is not a single querykit field: "Read" / "Change" are
 * `kind`, "Sensitive" is `risky`. So the toolbar runs on a hand-authored config
 * in the `query-config` shape (the live board's pattern) and
 * `externalCallsFiltersParam` turns its rules into the wire envelope.
 */

/** The Type control's synthetic field — never sent as is. */
export const CALL_TYPE_FIELD = "type";
export const CALL_OUTCOME_FIELD = "outcome";
export const CALL_PERSON_FIELD = "user.uuid";
export const CALL_DATE_FIELD = "created_at";

export type ExternalCallTypeFilter = "read" | "change" | "sensitive";

const TYPE_FILTERS: Record<ExternalCallTypeFilter, Record<string, Record<string, unknown>>> = {
  read: { kind: { $eq: "read" } },
  change: { kind: { $eq: "write" } },
  sensitive: { risky: { $eq: true } },
};

export const EXTERNAL_CALLS_FILTER_CONFIG: QueryConfig = {
  filterable: {
    [CALL_OUTCOME_FIELD]: {
      type: "enum",
      kind: "select",
      label: "Result",
      operators: ["$in"],
      values: Object.entries(EXTERNAL_CALL_OUTCOMES).map(([value, { label }]) => ({
        value,
        label,
      })),
    },
    [CALL_TYPE_FIELD]: {
      type: "enum",
      kind: "select",
      label: "Type",
      // One at a time: "Change" + "Sensitive" together has no single meaning.
      operators: ["$eq"],
      values: [
        { value: "read", label: "Read" },
        { value: "change", label: "Change" },
        { value: "sensitive", label: "Sensitive" },
      ],
    },
    [CALL_DATE_FIELD]: {
      type: "datetime",
      kind: "datetime",
      label: "Date",
      operators: ["$gte", "$lte"],
    },
  },
};

/** A single-value rule's value (`$eq` stores a string, a list keeps its first). */
const firstValue = (rule: FilterRule | undefined): string | undefined => {
  if (!rule) return undefined;
  return Array.isArray(rule.value) ? rule.value[0] : rule.value;
};

/**
 * The toolbar's rules → the `filters` JSON for `GET /ai/external/calls`:
 * Result → `outcome $in`, Type → `kind $eq` / `risky $eq true`, Person →
 * `user.uuid $eq`, Date → `created_at $gte/$lte`. `undefined` with nothing set.
 */
export function externalCallsFiltersParam(rules: FilterRule[]): string | undefined {
  const typeRule = rules.find((rule) => rule.field === CALL_TYPE_FIELD);
  const rest = rules.filter((rule) => rule.field !== CALL_TYPE_FIELD);
  const base = rulesToFiltersParam(rest, EXTERNAL_CALLS_FILTER_CONFIG);
  const filters: Record<string, Record<string, unknown>> = base ? JSON.parse(base) : {};

  const typeValue = firstValue(typeRule);
  const typeFilter = typeValue ? TYPE_FILTERS[typeValue as ExternalCallTypeFilter] : undefined;
  if (typeFilter) Object.assign(filters, typeFilter);

  return Object.keys(filters).length > 0 ? JSON.stringify(filters) : undefined;
}

/** The Person picker's uuid among the rules, or `null`. */
export function personFromRules(rules: FilterRule[]): string | null {
  return firstValue(rules.find((r) => r.field === CALL_PERSON_FIELD)) || null;
}

/** The rules with the Person picker set to `uuid` (or cleared with `null`). */
export function withPersonRule(rules: FilterRule[], uuid: string | null): FilterRule[] {
  const rest = rules.filter((r) => r.field !== CALL_PERSON_FIELD);
  return uuid
    ? [...rest, { id: "person", field: CALL_PERSON_FIELD, op: "$eq", value: uuid }]
    : rest;
}

/** Column id → querykit sort field (spec: `created_at`, `tool`, `duration_ms`). */
export const EXTERNAL_CALL_SORT_FIELDS: SortFieldMap = {
  created_at: "created_at",
  tool: "tool",
  duration_ms: "duration_ms",
};

/** Newest first unless a column is sorted. */
export const DEFAULT_EXTERNAL_CALLS_SORT = "created_at:desc";
