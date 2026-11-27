import { referenceFilterField, type FilterRule, type QueryConfig } from "@/shared/ui/query-filters";

/**
 * The gross board's quick filters, as a hand-authored `QueryConfig`: `GET
 * /gross-boards` has no `/query-config` and takes repeatable params
 * (`dispatcher_uuid[]`, `team_uuid[]`, `driver_uuid[]`), so the shared quick
 * filters are fed this config and their rules are mapped onto the params here —
 * the same arrangement as the live board.
 *
 * `dispatcher.uuid` + `team.uuid` is a linked pair (`linked-fields`): ONE
 * "Dispatcher" filter with People / Teams tabs. The endpoint ORs the two, so the
 * board runs it in `union` mode and both tabs may hold a selection.
 */
export const GROSS_BOARD_FILTER_CONFIG: QueryConfig = {
  filterable: {
    "dispatcher.uuid": referenceFilterField(
      "Dispatcher",
      "dispatchers",
      "/api/v1/dispatchers",
      "full_name",
    ),
    "team.uuid": referenceFilterField("Managing team", "teams", "/api/v1/core/teams", "name"),
    "driver.uuid": referenceFilterField("Driver", "drivers", "/api/v1/drivers", "full_name"),
  },
};

export const GROSS_BOARD_QUICK_FILTER_FIELDS = ["dispatcher.uuid", "driver.uuid"] as const;

export interface GrossBoardSelection {
  dispatcherUuids: string[];
  teamUuids: string[];
  driverUuids: string[];
}

const FIELD_OF: Record<keyof GrossBoardSelection, string> = {
  dispatcherUuids: "dispatcher.uuid",
  teamUuids: "team.uuid",
  driverUuids: "driver.uuid",
};

/** The board's selection as the rules the shared quick filters edit. */
export function grossBoardRules(selection: GrossBoardSelection): FilterRule[] {
  return (Object.keys(FIELD_OF) as (keyof GrossBoardSelection)[])
    .filter((key) => selection[key].length > 0)
    .map((key) => ({ id: FIELD_OF[key], field: FIELD_OF[key], op: "$in", value: selection[key] }));
}

/** Rules back into the selection. Only `$in` counts — nothing else is ever emitted here. */
export function grossBoardSelection(rules: FilterRule[]): GrossBoardSelection {
  const valuesOf = (field: string): string[] => {
    const rule = rules.find((r) => r.field === field && r.op === "$in");
    if (!rule) return [];
    return (Array.isArray(rule.value) ? rule.value : String(rule.value).split(","))
      .map((value) => value.trim())
      .filter(Boolean);
  };
  return {
    dispatcherUuids: valuesOf(FIELD_OF.dispatcherUuids),
    teamUuids: valuesOf(FIELD_OF.teamUuids),
    driverUuids: valuesOf(FIELD_OF.driverUuids),
  };
}

/** Same members, any order — a re-ordered pick must not refetch the board. */
export const sameUuids = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && [...a].sort().join(",") === [...b].sort().join(",");
