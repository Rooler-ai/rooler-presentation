import type {
  ExternalAreaOption,
  ExternalSettingsRead,
  ExternalSettingsUpsert,
} from "@/shared/api/generated/models";

/** The optimistic read: the defined fields of a PUT body over the cached settings. */
export function applySettingsPatch(
  settings: ExternalSettingsRead,
  body: ExternalSettingsUpsert,
): ExternalSettingsRead {
  return {
    ...settings,
    ...(body.enabled != null ? { enabled: body.enabled } : {}),
    ...(body.allow_writes != null ? { allow_writes: body.allow_writes } : {}),
    ...(body.risky_writes != null ? { risky_writes: body.risky_writes } : {}),
    ...(body.disabled_areas != null ? { disabled_areas: body.disabled_areas } : {}),
  };
}

/** Spec §3.3 — the label people see for each tool area key. */
export const EXTERNAL_AREA_LABELS: Readonly<Record<string, string>> = {
  loads: "Loads",
  dispatch: "Dispatch & trips",
  drivers: "Drivers",
  fleet: "Trucks, trailers & maintenance",
  safety: "Safety & compliance",
  partners: "Brokers, vendors & facilities",
  tasks: "Tasks & notes",
  telegram: "Telegram",
  connected_apps: "Connected apps (calendar, QuickBooks, Slack…)",
  payroll: "Driver pay & settlements",
  accounting: "Accounting, AR & bills",
  people: "Staff, HR & internal chat",
  hiring: "Driver hiring",
  operations: "Tracking, fuel, tolls & EDI",
  insights: "Reports & exports",
  records: "Records & lookups",
};

/** `snake_case` → "Sentence case": `update_load` → "Update load", `connected_apps` → "Connected apps". */
export function prettifyKey(key: string): string {
  const words = key.replace(/[_-]+/g, " ").trim().replace(/\s+/g, " ");
  return words ? words.charAt(0).toUpperCase() + words.slice(1).toLowerCase() : key;
}

/** An area's label: the spec's table, else the key prettified (a new area from the backend). */
export function externalAreaLabel(key: string): string {
  return EXTERNAL_AREA_LABELS[key] ?? prettifyKey(key);
}

/** One row of the Areas list: allowed = not in `disabled_areas`. */
export type ExternalAreaRow = ExternalAreaOption & { label: string; allowed: boolean };

export function externalAreaRows(settings: ExternalSettingsRead): ExternalAreaRow[] {
  const disabled = new Set(settings.disabled_areas ?? []);
  return (settings.available_areas ?? []).map((area) => ({
    ...area,
    label: externalAreaLabel(area.key),
    allowed: !disabled.has(area.key),
  }));
}

/**
 * The full new `disabled_areas` list after one toggle (the PUT replaces the
 * whole list). Keeps the existing order, appends a newly switched-off key.
 */
export function toggleDisabledArea(
  disabledAreas: readonly string[] | undefined,
  key: string,
  allowed: boolean,
): string[] {
  const current = [...(disabledAreas ?? [])];
  if (allowed) return current.filter((k) => k !== key);
  return current.includes(key) ? current : [...current, key];
}
