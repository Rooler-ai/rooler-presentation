import { z } from "zod";

import type { CrashDetail, CrashUpdate } from "@/shared/api/generated/models";

import { crashPlace } from "./crash-format";
import { CPDP_CRASH_TYPE_LABELS } from "./crash-main";
import { orNull, toCount, toOccurredAt, towAway } from "./report-crash-form";

/**
 * Edit a crash (`PATCH /safety/crashes/{uuid}`, `CrashUpdate`, partial): the
 * report's facts, the drivers, units and the load, and what the crash page shows besides
 * — work zone, vehicles, the police report and agency, the crash type and the
 * story. Like the report form, the schema only shapes the values: the server
 * checks them and its 422 is shown as sent. Whether the driver was ticketed is
 * answered in the Post-accident test panel (`PATCH …/ticket`), not here.
 */
export const editCrashFormSchema = z.object({
  occurred_date: z.string(),
  occurred_time: z.string(),
  location_text: z.string(),
  driver_uuid: z.string(),
  second_driver_uuid: z.string(),
  truck_uuid: z.string(),
  trailer_uuid: z.string(),
  load_uuid: z.string(),
  fatalities: z.string(),
  injuries: z.string(),
  tow_away: z.enum(["", "yes", "no"]),
  hazmat_released: z.boolean(),
  in_work_zone: z.boolean(),
  vehicles_involved: z.string(),
  police_report_number: z.string(),
  police_agency: z.string(),
  crash_type: z.string(),
  description: z.string(),
});

export type EditCrashFormValues = z.infer<typeof editCrashFormSchema>;

/** The crash type select: the CPDP types, then "none of these" (`none`). */
export const CRASH_TYPE_OPTIONS: readonly { value: string; label: string }[] = [
  ...Object.entries(CPDP_CRASH_TYPE_LABELS).map(([value, label]) => ({ value, label })),
  { value: "none", label: "None of these" },
];

/**
 * The crash type select for this crash (FRONTEND-322 #11, handoff 43): the
 * types FMCSA reviews for the crash's date (`crash_types`, "none" last), else
 * the full list. A type already on the crash that isn't on its date's list
 * stays as an option so the select still names it (a re-save doesn't send it).
 */
export const crashTypeOptions = (
  crash: Pick<CrashDetail, "crash_types" | "cpdp_crash_type">,
): readonly { value: string; label: string }[] => {
  const forDate = crash.crash_types ?? [];
  if (forDate.length === 0) return CRASH_TYPE_OPTIONS;
  const options = forDate.map((type) => ({ value: type.key, label: type.label }));
  const current = crash.cpdp_crash_type;
  if (current && !options.some((option) => option.value === current)) {
    options.unshift({ value: current, label: CPDP_CRASH_TYPE_LABELS[current] ?? current });
  }
  return options;
};

/**
 * Which `CrashUpdate` keys each input writes — `locked_fields` names those
 * (handoff 40, item 11). The place box is locked only when the town is too:
 * on a crash FMCSA created `location_text` is always listed, yet a
 * "City, ST" there still gives the town while `city` isn't locked.
 */
const LOCK_KEYS: Partial<Record<keyof EditCrashFormValues, readonly string[]>> = {
  occurred_date: ["occurred_at"],
  occurred_time: ["occurred_at"],
  location_text: ["location_text", "city"],
  driver_uuid: ["driver_uuid"],
  second_driver_uuid: ["second_driver_uuid"],
  truck_uuid: ["truck_uuid"],
  trailer_uuid: ["trailer_uuid"],
  load_uuid: ["load_uuid"],
  fatalities: ["fatalities"],
  injuries: ["injuries_treated_away"],
  tow_away: ["tow_away"],
  hazmat_released: ["hazmat_released"],
  in_work_zone: ["in_construction_work_zone"],
  vehicles_involved: ["vehicles_involved"],
  police_report_number: ["police_report_number"],
  police_agency: ["police_agency"],
  crash_type: ["cpdp_crash_type"],
  description: ["description"],
};

/** The inputs to disable: every one whose `CrashUpdate` keys are all in `locked_fields`. */
export const lockedEditFields = (
  lockedFields: readonly string[] | null | undefined,
): ReadonlySet<keyof EditCrashFormValues> => {
  const locked = new Set(lockedFields ?? []);
  const out = new Set<keyof EditCrashFormValues>();
  if (locked.size === 0) return out;
  for (const [field, keys] of Object.entries(LOCK_KEYS) as [
    keyof EditCrashFormValues,
    readonly string[],
  ][]) {
    if (keys.every((key) => locked.has(key))) out.add(field);
  }
  return out;
};

/**
 * The inputs a 422 names: FMCSA's "… can't be changed here: vehicles_involved
 * (Vehicles involved), …" lists `key (Label)`; a crash type off the date's
 * list is about the crash type.
 */
export const crashUpdateErrorFields = (detail: string): (keyof EditCrashFormValues)[] => {
  if (/crash type/i.test(detail) && !/FMCSA owns/i.test(detail)) return ["crash_type"];
  const keys = new Set(Array.from(detail.matchAll(/([a-z_]+) \(/g), (match) => match[1]));
  return (Object.entries(LOCK_KEYS) as [keyof EditCrashFormValues, readonly string[]][])
    .filter(([, writes]) => writes.some((key) => keys.has(key)))
    .map(([field]) => field);
};

/** The form as the crash stands. */
export const crashEditValues = (crash: CrashDetail): EditCrashFormValues => ({
  occurred_date: crash.occurred_on ?? "",
  occurred_time: crash.occurred_time?.slice(0, 5) ?? "",
  location_text: crashPlace({ city: crash.city, state: crash.state }) ?? crash.location ?? "",
  driver_uuid: crash.driver?.uuid ?? "",
  second_driver_uuid: crash.second_driver?.uuid ?? "",
  truck_uuid: crash.truck?.uuid ?? "",
  trailer_uuid: crash.trailer?.uuid ?? "",
  load_uuid: crash.load?.uuid ?? "",
  fatalities: String(crash.fatalities ?? 0),
  injuries: String(crash.injuries ?? 0),
  tow_away: crash.towaway === true ? "yes" : crash.towaway === false ? "no" : "",
  hazmat_released: crash.hazmat_release === true,
  in_work_zone: crash.in_construction_work_zone === true,
  vehicles_involved: crash.vehicles_involved ? String(crash.vehicles_involved) : "",
  police_report_number: crash.police_report_number ?? "",
  police_agency: crash.reporting_agency ?? "",
  crash_type: crash.cpdp_crash_type ?? "",
  description: crash.description ?? "",
});

/** The linked records; an emptied one goes out as `null` (the load too, BAC-490). */
const LINKS = [
  "driver_uuid",
  "second_driver_uuid",
  "truck_uuid",
  "trailer_uuid",
  "load_uuid",
] as const;

/**
 * Only what changed: an emptied link goes out as `null` (it unlinks), a moved
 * day or time as the `occurred_at` + `timezone` pair (the server re-runs the
 * test answer on it). `{}` when nothing changed.
 */
export const toCrashUpdate = (
  values: EditCrashFormValues,
  before: EditCrashFormValues,
  timezone: string,
): CrashUpdate => {
  const body: CrashUpdate = {};
  const changed = (key: keyof EditCrashFormValues) => values[key] !== before[key];

  if (changed("occurred_date") || changed("occurred_time")) {
    body.occurred_at = toOccurredAt(values.occurred_date, values.occurred_time);
    body.timezone = timezone;
  }
  if (changed("location_text")) body.location_text = orNull(values.location_text);
  for (const key of LINKS) if (changed(key)) body[key] = values[key] || null;
  if (changed("fatalities")) body.fatalities = toCount(values.fatalities);
  if (changed("injuries")) body.injuries_treated_away = toCount(values.injuries);
  if (changed("tow_away")) body.tow_away = towAway(values.tow_away);
  if (changed("hazmat_released")) body.hazmat_released = values.hazmat_released;
  if (changed("in_work_zone")) body.in_construction_work_zone = values.in_work_zone;
  if (changed("vehicles_involved"))
    body.vehicles_involved = values.vehicles_involved ? toCount(values.vehicles_involved) : null;
  if (changed("police_report_number"))
    body.police_report_number = orNull(values.police_report_number);
  if (changed("police_agency")) body.police_agency = orNull(values.police_agency);
  if (changed("crash_type")) body.cpdp_crash_type = values.crash_type || null;
  if (changed("description")) body.description = orNull(values.description);
  return body;
};
