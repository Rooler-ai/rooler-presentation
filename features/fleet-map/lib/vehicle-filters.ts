import type { FilterRule, QueryConfig } from "@/shared/ui/query-filters";

import type { FleetVehicle } from "../model";

export const DISPATCHER_FILTER_FIELD = "dispatcher.uuid";

/**
 * The list panel's quick filter, authored here: the map has no
 * `/query-config`. The whole fleet is on the page and filtered in the browser,
 * so the options are the dispatchers the fleet actually has — one with no
 * units could only ever empty the list.
 */
export const buildFleetFilterConfig = (vehicles: FleetVehicle[]): QueryConfig => {
  const names = new Map<string, string>();
  for (const vehicle of vehicles) {
    if (vehicle.dispatcher) names.set(vehicle.dispatcher.uuid, vehicle.dispatcher.name);
  }
  const values = [...names]
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label));
  return {
    filterable: {
      [DISPATCHER_FILTER_FIELD]: {
        type: "enum",
        kind: "select",
        label: "Dispatcher",
        operators: ["$in"],
        values,
      },
    },
  };
};

/**
 * The picked values of a field's `$in` rule, or null when it is unfiltered.
 * Any other operator is ignored — the UI only emits `$in`, and honouring a
 * hand-edited `$nin` as an `$in` would invert it. The scalar comma-joined form
 * splits the way the shared serializer writes it.
 */
const pickedValues = (rules: FilterRule[], field: string): Set<string> | null => {
  const rule = rules.find((r) => r.field === field && r.op === "$in");
  if (!rule) return null;
  const values = (Array.isArray(rule.value) ? rule.value : String(rule.value).split(","))
    .map((v) => v.trim())
    .filter(Boolean);
  return values.length ? new Set(values) : null;
};

const matches = (value: string | undefined, query: string) =>
  value?.toLowerCase().includes(query) ?? false;

/** Search (number, driver, co-driver, dispatcher) and the dispatcher filter, over the loaded fleet. */
export const filterFleetVehicles = (
  vehicles: FleetVehicle[],
  { search, rules }: { search: string; rules: FilterRule[] },
): FleetVehicle[] => {
  const query = search.trim().toLowerCase();
  const dispatchers = pickedValues(rules, DISPATCHER_FILTER_FIELD);
  if (!query && !dispatchers) return vehicles;

  return vehicles.filter((vehicle) => {
    if (dispatchers && !(vehicle.dispatcher && dispatchers.has(vehicle.dispatcher.uuid))) {
      return false;
    }
    return (
      !query ||
      matches(vehicle.number, query) ||
      matches(vehicle.driver?.name, query) ||
      matches(vehicle.coDriver?.name, query) ||
      matches(vehicle.dispatcher?.name, query)
    );
  });
};
