import type { FilterRule } from "./types";

/** Short local id for a new rule (React keys / addressing). */
export function uid(): string {
  return Math.random().toString(36).slice(2, 9);
}

/**
 * The rules that make up one field's filter.
 *
 * A field is one chip in the UI but may be more than one predicate on the wire
 * — a date range is `{"$gte": …, "$lte": …}`, two rules over the same field.
 */
export function rulesForField(rules: FilterRule[], field: string): FilterRule[] {
  return rules.filter((r) => r.field === field);
}

/**
 * Replace everything filtering `field` with `next`, keeping the position of the
 * field among the other rules so an edit doesn't reshuffle the chips.
 */
export function replaceField(rules: FilterRule[], field: string, next: FilterRule[]): FilterRule[] {
  const out: FilterRule[] = [];
  let inserted = false;
  for (const rule of rules) {
    if (rule.field !== field) {
      out.push(rule);
      continue;
    }
    if (!inserted) {
      out.push(...next);
      inserted = true;
    }
  }
  if (!inserted) out.push(...next);
  return out;
}

/** Replace (or add) the single rule for a field. */
export function withRule(rules: FilterRule[], rule: FilterRule): FilterRule[] {
  return replaceField(rules, rule.field, [rule]);
}

/** Drop every rule for a field. */
export function withoutField(rules: FilterRule[], field: string): FilterRule[] {
  return replaceField(rules, field, []);
}

/** Distinct fields being filtered — what the toolbar badge counts. */
export function activeFieldCount(rules: FilterRule[]): number {
  return new Set(rules.map((r) => r.field)).size;
}
