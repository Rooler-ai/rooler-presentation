import { fieldWidget, isRenderableWidget } from "./kind";
import { rulesForField } from "./rules";
import type { FilterRule, QueryConfig } from "./types";

/**
 * Linked fields — two server fields that are the two halves of ONE question.
 *
 * "Who dispatches this?" is a person XOR a team (BAC-383/384): a driver carries
 * `current_dispatcher` or `managing_team`, a load `dispatcher` or
 * `assigned_team`. The backend keeps them as two filterable fields, and the
 * rules stay two real fields on the wire — but in the UI they are one filter
 * with a People / Teams tab strip, the same shape as the assign control.
 *
 * The pairs are listed by field name because `query-config` has no way to say
 * "these two belong together"; a pair only activates when BOTH fields are
 * filterable on the board in question.
 */
const LINKED_PAIRS: ReadonlyArray<readonly [primary: string, secondary: string]> = [
  ["current_dispatcher.uuid", "managing_team.uuid"], // drivers
  ["dispatcher.uuid", "assigned_team.uuid"], // loads
  ["dispatcher.uuid", "team.uuid"], // live board (hand-authored config)
];

export const LINKED_TAB_LABELS = { primary: "People", secondary: "Teams" } as const;

/**
 * How the two halves combine on the wire.
 * - `exclusive` (default): the querykit envelope ANDs its fields, and a row is
 *   never both person- and team-managed, so filtering on both would always be
 *   empty — picking on one tab clears the other.
 * - `union`: the endpoint ORs the two params (live board, gross board), so both
 *   halves may hold a selection at once.
 */
export type LinkedMode = "exclusive" | "union";

export interface LinkedFields {
  /** The field the combined filter is listed under ("Dispatcher"). */
  primary: string;
  /** The field folded into it ("Managing team"). */
  secondary: string;
}

const renderable = (config: QueryConfig | undefined, field: string): boolean => {
  const fieldConfig = config?.filterable?.[field];
  return Boolean(fieldConfig) && isRenderableWidget(fieldWidget(fieldConfig));
};

/** The pair `field` belongs to (as either half) on this board, or `null`. */
export function linkedFieldsOf(
  config: QueryConfig | undefined,
  field: string,
): LinkedFields | null {
  for (const [primary, secondary] of LINKED_PAIRS) {
    if (field !== primary && field !== secondary) continue;
    if (renderable(config, primary) && renderable(config, secondary)) return { primary, secondary };
  }
  return null;
}

/**
 * Fold every linked secondary into its primary: the secondary disappears from
 * the list, and if only the secondary was listed the primary takes its place —
 * the combined filter is always reached through the primary.
 */
export function foldLinkedFields(config: QueryConfig | undefined, fields: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const field of fields) {
    const pair = linkedFieldsOf(config, field);
    const shown = pair ? pair.primary : field;
    if (seen.has(shown)) continue;
    seen.add(shown);
    out.push(shown);
  }
  return out;
}

/** How many values a field's rules select — a range is one selection, a list its length. */
const selectionCount = (fieldRules: FilterRule[]): number =>
  fieldRules.length > 1
    ? 1
    : fieldRules[0]
      ? Array.isArray(fieldRules[0].value)
        ? fieldRules[0].value.length
        : 1
      : 0;

/** Selected values across a field and, when linked, its other half. */
export function linkedSelectionCount(
  config: QueryConfig | undefined,
  rules: FilterRule[],
  field: string,
): number {
  const pair = linkedFieldsOf(config, field);
  const fields = pair ? [pair.primary, pair.secondary] : [field];
  return fields.reduce((sum, f) => sum + selectionCount(rulesForField(rules, f)), 0);
}
