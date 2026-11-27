import { CONTRACT_TYPE_LABELS, CONTRACT_TYPE_VALUES } from "@/shared/schemas";
import {
  referenceFilterField,
  type EnumValueOption,
  type FieldConfig,
  type FilterFieldOption,
  type FilterRule,
  type QueryConfig,
} from "@/shared/ui/query-filters";

import { STATUS_CONFIG } from "./status-config";
import type { LiveBoardListParams } from "./types";

/**
 * FRONTEND-127: the live board's filter panel is the same `QueryFilterPanel`
 * the querykit tables use, but `GET /live-board` exposes no `/query-config`
 * and takes no `filters` envelope — only discrete repeatable params
 * (`driver_uuid=…&driver_uuid=…`). So the config is authored statically here
 * (reference metadata mirrors what `/loads/query-config` serves for the same
 * entities), and {@link rulesToLiveBoardFilterParams} maps the panel's rules
 * onto those params instead of the envelope.
 *
 * Every field is `$in`-only on purpose: one multi-select per dimension, no
 * operator picker noise.
 */

// Shared with the gross board, whose endpoint is param-driven the same way.
const referenceField = referenceFilterField;

/**
 * One multi-select over a closed set — `select` is the panel's widget hint.
 *
 * Values carry their own display text, the same shape `query-config` ships
 * (BAC-368). This board authors them by hand because `/live-board` has no
 * `query-config` of its own; the wording comes from the status/contract
 * configs the table itself reads, so filter and column always agree.
 */
const enumField = (label: string, values: EnumValueOption[]): FieldConfig => ({
  type: "enum",
  kind: "select",
  label,
  operators: ["$in"],
  values,
});

export const LIVE_BOARD_FILTER_CONFIG: QueryConfig = {
  filterable: {
    "dispatcher.uuid": referenceField(
      "Dispatcher",
      "dispatchers",
      "/api/v1/dispatchers",
      "full_name",
    ),
    // The other half of "Dispatcher": a rig is run by a person XOR a team
    // (BAC-384). The panel folds the two into ONE filter with People / Teams
    // tabs (`linked-fields`); the endpoint ORs them, so the board passes
    // `linkedMode="union"` and a pick on both tabs widens the result.
    "team.uuid": referenceField("Managing team", "teams", "/api/v1/core/teams", "name"),
    "driver.uuid": referenceField("Driver", "drivers", "/api/v1/drivers", "full_name"),
    "truck.uuid": referenceField("Truck", "trucks", "/api/v1/trucks", "truck_number"),
    "trailer.uuid": referenceField("Trailer", "trailers", "/api/v1/trailers", "trailer_number"),
    "broker.uuid": referenceField("Broker", "brokers", "/api/v1/brokers", "name"),
    "load.uuid": referenceField("Load", "loads", "/api/v1/loads", "load_number"),
    // `short_address` is what the board's own column prints; `name` is often
    // blank on an ad-hoc address.
    "place.uuid": referenceField("Current stop", "places", "/api/v1/places", "short_address"),
    status: enumField(
      "Status",
      STATUS_CONFIG.map((s) => ({ value: s.value, label: s.label })),
    ),
    contract_type: enumField(
      "Contract type",
      CONTRACT_TYPE_VALUES.map((value) => ({ value, label: CONTRACT_TYPE_LABELS[value] })),
    ),
    /* A boolean on the endpoint, an enum here: the panel's boolean editor can
       only offer "True"/"False", and this reads as On time / Late. Picking both
       is the same as not filtering — see the mapper. */
    on_time: enumField("ETA", [
      { value: "true", label: "On time" },
      { value: "false", label: "Late" },
    ]),
  },
};

export const LIVE_BOARD_FILTER_OPTIONS: Record<string, FilterFieldOption[]> = {
  status: STATUS_CONFIG.map((s) => ({ value: s.value, label: s.label, dotColor: s.color })),
  contract_type: CONTRACT_TYPE_VALUES.map((value) => ({
    value,
    label: CONTRACT_TYPE_LABELS[value],
  })),
  on_time: [
    { value: "true", label: "On time" },
    { value: "false", label: "Late" },
  ],
};

const FIELD_TO_PARAM = {
  "dispatcher.uuid": "dispatcher_uuid",
  "team.uuid": "team_uuid",
  "driver.uuid": "driver_uuid",
  "truck.uuid": "truck_uuid",
  "trailer.uuid": "trailer_uuid",
  "broker.uuid": "broker_uuid",
  "load.uuid": "load_uuid",
  "place.uuid": "place_uuid",
  status: "status",
  contract_type: "contract_type",
} as const satisfies Record<string, keyof LiveBoardListParams>;

export type LiveBoardFilterParams = Pick<
  LiveBoardListParams,
  (typeof FIELD_TO_PARAM)[keyof typeof FIELD_TO_PARAM] | "on_time"
>;

/**
 * Panel rules → the endpoint's discrete array params. Unknown fields no-op,
 * and so does any operator other than `$in` — the UI only ever emits `$in`,
 * but a hand-edited `?filters=` URL can carry e.g. `$nin`, and mapping that
 * to the plain param would silently INVERT the exclusion. The scalar
 * comma-joined `$in` form (`"READY,REST"`) splits like the shared
 * serializer does, so a shared URL in that shape filters correctly.
 */
export const rulesToLiveBoardFilterParams = (rules: FilterRule[]): LiveBoardFilterParams => {
  const params: Record<string, string[] | boolean> = {};
  for (const rule of rules) {
    if (rule.op !== "$in") continue;
    const values = (Array.isArray(rule.value) ? rule.value : String(rule.value).split(","))
      .map((v) => v.trim())
      .filter(Boolean);
    if (!values.length) continue;

    /* `on_time` is the one scalar the endpoint takes. Both boxes ticked means
       "on time or late", which is every driver whose ETA is known — but the
       param cannot say that, and sending one of the two would quietly drop the
       other half. Leaving it off is the honest reading. */
    if (rule.field === "on_time") {
      if (values.length === 1) params.on_time = values[0] === "true";
      continue;
    }

    const key = FIELD_TO_PARAM[rule.field as keyof typeof FIELD_TO_PARAM];
    if (!key) continue;
    params[key] = values;
  }
  return params as LiveBoardFilterParams;
};
