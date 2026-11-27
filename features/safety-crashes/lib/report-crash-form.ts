import { z } from "zod";

import type {
  CrashCreate,
  CrashCreateDriverCited,
  TestRequirementRequest,
} from "@/shared/api/generated/models";
import { companyUuidSchema } from "@/shared/tenancy";

import { parseCrashPlace, wallClockNow, zoneForPlace, type CrashPlace } from "./crash-time-zone";

/**
 * "Report a crash" (`POST /safety/crashes`, handoff 03; FRONTEND-322 #4). The
 * schema asks for the facts the server would refuse without — company, when,
 * the nearest city and state, the driver, the tow-away answer and, once the
 * crash is recordable, the ticket — with the server's own words
 * (design-crashes.md §3), so every missing fact shows under its field at once
 * instead of the server's one-at-a-time 422. The server still checks them;
 * its 422 lands on the field it names (`reportCrashErrorField`).
 *
 * Selects keep string answers (`""` = "Choose", never an option: Radix
 * forbids an empty item value); the mappers turn them into the API's
 * booleans / enums. Counts are digit strings, `""` → 0. `timezone` is the
 * zone the reporter picked on purpose; `""` = the zone of the place.
 */
const reportCrashFormShape = z.object({
  company_uuid: companyUuidSchema(true),
  occurred_date: z.string(),
  occurred_time: z.string(),
  timezone: z.string(),
  location_text: z.string(),
  driver_uuid: z.string(),
  second_driver_uuid: z.string(),
  truck_uuid: z.string(),
  trailer_uuid: z.string(),
  load_uuid: z.string(),
  fatalities: z.string(),
  injuries: z.string(),
  vehicles_involved: z.string(),
  tow_away: z.enum(["", "yes", "no"]),
  driver_cited: z.enum(["", "yes", "no", "unknown"]),
  cited_date: z.string(),
  cited_time: z.string(),
  hazmat_released: z.boolean(),
  in_work_zone: z.boolean(),
  police_report_number: z.string(),
  description: z.string(),
});

export type ReportCrashFormValues = z.infer<typeof reportCrashFormShape>;

export const REPORT_CRASH_FORM_DEFAULTS: ReportCrashFormValues = {
  company_uuid: "",
  occurred_date: "",
  occurred_time: "",
  timezone: "",
  location_text: "",
  driver_uuid: "",
  second_driver_uuid: "",
  truck_uuid: "",
  trailer_uuid: "",
  load_uuid: "",
  fatalities: "0",
  injuries: "0",
  vehicles_involved: "",
  tow_away: "",
  driver_cited: "",
  cited_date: "",
  cited_time: "",
  hazmat_released: false,
  in_work_zone: false,
  police_report_number: "",
  description: "",
};

export const TOW_AWAY_OPTIONS = [
  { value: "yes", label: "Yes, too damaged to drive" },
  { value: "no", label: "No" },
] as const;

export const DRIVER_CITED_OPTIONS = [
  { value: "yes", label: "Yes, a moving violation" },
  { value: "no", label: "No" },
  { value: "unknown", label: "Not yet known" },
] as const;

/** The server's words for each missing or wrong fact (design-crashes.md §3, handoff 41). */
export const REPORT_CRASH_MESSAGES = {
  when: "Enter when it happened.",
  future: "When it happened can’t be in the future.",
  place: "Enter the nearest city and state.",
  driver: "Choose the driver.",
  towed: "Say whether anything was towed.",
  ticket: "Say whether the driver was ticketed.",
  citedBefore: "When the ticket was issued can’t be before the crash.",
  citedFuture: "When the ticket was issued can’t be in the future.",
} as const;

/** Digits only, for the count inputs. */
export const digitsOnly = (raw: string): string => raw.replace(/\D/g, "");

export const toCount = (value: string): number => {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

export const orNull = (value: string): string | null => {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
};

/**
 * The naive local `occurred_at` (`YYYY-MM-DDTHH:MM:00`) the server reads as
 * the crash's local wall time. A date without a time is midnight; no date → null.
 */
export const toOccurredAt = (date: string, time: string): string | null =>
  date ? `${date}T${time || "00:00"}:00` : null;

export const towAway = (value: ReportCrashFormValues["tow_away"]): boolean | null =>
  value === "" ? null : value === "yes";

const driverCited = (value: ReportCrashFormValues["driver_cited"]): CrashCreateDriverCited =>
  value === "" ? null : value;

/** The browser's IANA zone — only the fallback while no place gives one. */
export const browserTimeZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone;

/**
 * The crash's zone as the form knows it: the one picked on purpose, else the
 * place's (`parseCrashPlace` / `zoneForPlace`), else `null` (no state yet).
 */
export interface ReportCrashZone {
  zone: string | null;
  picked: boolean;
  place: CrashPlace | null;
}

export const reportCrashZone = (
  values: Pick<ReportCrashFormValues, "timezone" | "location_text">,
): ReportCrashZone => {
  const place = parseCrashPlace(values.location_text);
  if (values.timezone) return { zone: values.timezone, picked: true, place };
  return { zone: zoneForPlace(place), picked: false, place };
};

/** The zone the clock checks and the preview use: the crash's, else the browser's. */
const effectiveZone = (values: ReportCrashFormValues): string =>
  reportCrashZone(values).zone ?? browserTimeZone();

/** 49 CFR 390.15: someone died, someone was treated away from the scene, or a tow-away. */
export const isRecordableAnswer = (values: ReportCrashFormValues): boolean =>
  toCount(values.fatalities) > 0 || toCount(values.injuries) > 0 || values.tow_away === "yes";

const citedAtWall = (values: ReportCrashFormValues): string | null =>
  values.driver_cited === "yes" ? toOccurredAt(values.cited_date, values.cited_time) : null;

type FieldIssue = { path: keyof ReportCrashFormValues; message: string };

/**
 * Every missing or wrong fact at once, in the form's order. `now` is the
 * moment of the check; times compare as naive wall times in the crash's zone.
 */
export const reportCrashIssues = (values: ReportCrashFormValues, now: Date): FieldIssue[] => {
  const issues: FieldIssue[] = [];
  const nowWall = wallClockNow(effectiveZone(values), now);
  const occurred = toOccurredAt(values.occurred_date, values.occurred_time);
  if (!occurred) issues.push({ path: "occurred_date", message: REPORT_CRASH_MESSAGES.when });
  else if (occurred.slice(0, 16) > nowWall)
    issues.push({
      path: values.occurred_date > nowWall.slice(0, 10) ? "occurred_date" : "occurred_time",
      message: REPORT_CRASH_MESSAGES.future,
    });
  if (!values.location_text.trim())
    issues.push({ path: "location_text", message: REPORT_CRASH_MESSAGES.place });
  if (!values.driver_uuid)
    issues.push({ path: "driver_uuid", message: REPORT_CRASH_MESSAGES.driver });
  if (values.tow_away === "")
    issues.push({ path: "tow_away", message: REPORT_CRASH_MESSAGES.towed });
  if (isRecordableAnswer(values) && values.driver_cited === "")
    issues.push({ path: "driver_cited", message: REPORT_CRASH_MESSAGES.ticket });
  const cited = citedAtWall(values);
  if (cited) {
    if (occurred && cited < occurred)
      issues.push({ path: "cited_date", message: REPORT_CRASH_MESSAGES.citedBefore });
    else if (cited.slice(0, 16) > nowWall)
      issues.push({ path: "cited_date", message: REPORT_CRASH_MESSAGES.citedFuture });
  }
  return issues;
};

export const reportCrashFormSchema = reportCrashFormShape.superRefine((values, ctx) => {
  for (const issue of reportCrashIssues(values, new Date())) {
    ctx.addIssue({ code: "custom", path: [issue.path], message: issue.message });
  }
});

/** The last day the date picker offers: today where the crash happened. */
export const reportCrashMaxDate = (values: ReportCrashFormValues, now: Date): string =>
  wallClockNow(effectiveZone(values), now).slice(0, 10);

/**
 * The save button: "Save" until harm or towing is answered (a count above 0
 * or the tow-away answer) and the server's verdict is in, then "Save the
 * crash" for a recordable crash and "Save as an incident" for one that isn't.
 */
export const reportSaveLabel = (
  values: ReportCrashFormValues,
  recordable: boolean | undefined,
): string => {
  const answered =
    values.tow_away !== "" || toCount(values.fatalities) > 0 || toCount(values.injuries) > 0;
  if (!answered || recordable === undefined) return "Save";
  return recordable ? "Save the crash" : "Save as an incident";
};

/** The server's 422 sentence → the field it is about, or `null` (the alert slot). */
export const reportCrashErrorField = (detail: string): keyof ReportCrashFormValues | null => {
  const byMessage: [string, keyof ReportCrashFormValues][] = [
    [REPORT_CRASH_MESSAGES.when, "occurred_date"],
    [REPORT_CRASH_MESSAGES.future, "occurred_date"],
    [REPORT_CRASH_MESSAGES.place, "location_text"],
    [REPORT_CRASH_MESSAGES.driver, "driver_uuid"],
    [REPORT_CRASH_MESSAGES.towed, "tow_away"],
    [REPORT_CRASH_MESSAGES.ticket, "driver_cited"],
    [REPORT_CRASH_MESSAGES.citedBefore, "cited_date"],
    [REPORT_CRASH_MESSAGES.citedFuture, "cited_date"],
  ];
  // The server writes ’ in some sentences and ' in others: compare without it.
  const plain = (text: string) => text.replace(/[’']/g, "'").trim();
  return byMessage.find(([message]) => plain(message) === plain(detail))?.[1] ?? null;
};

/**
 * The live 382.303 preview body. It sends the crash's place (the server takes
 * the zone from it) and the same `occurred_at` the save does, so the
 * deadlines in the box are the ones that get saved; a picked zone goes with
 * `timezone_picked`.
 */
export const toTestRequirementRequest = (values: ReportCrashFormValues): TestRequirementRequest => {
  const { picked, place } = reportCrashZone(values);
  return {
    occurred_at: toOccurredAt(values.occurred_date, values.occurred_time),
    timezone: effectiveZone(values),
    timezone_picked: picked,
    state: place?.state ?? null,
    city: place?.city ?? null,
    fatalities: toCount(values.fatalities),
    injuries_treated_away: toCount(values.injuries),
    tow_away: towAway(values.tow_away),
    driver_cited: driverCited(values.driver_cited),
    cited_at: citedAtWall(values),
  };
};

/**
 * The `CrashCreate` body ("Save the crash" / "Save as an incident"), without
 * the company — the dialog adds it with `withCompanyUuid`. The place goes as
 * `location_text` (the server reads the town and state from it).
 */
export const toCrashCreate = (values: ReportCrashFormValues): CrashCreate => {
  const { picked } = reportCrashZone(values);
  return {
    occurred_at: toOccurredAt(values.occurred_date, values.occurred_time),
    timezone: effectiveZone(values),
    timezone_picked: picked,
    location_text: orNull(values.location_text),
    driver_uuid: orNull(values.driver_uuid),
    second_driver_uuid: orNull(values.second_driver_uuid),
    truck_uuid: orNull(values.truck_uuid),
    trailer_uuid: orNull(values.trailer_uuid),
    load_uuid: orNull(values.load_uuid),
    fatalities: toCount(values.fatalities),
    injuries_treated_away: toCount(values.injuries),
    vehicles_involved: values.vehicles_involved ? toCount(values.vehicles_involved) : null,
    tow_away: towAway(values.tow_away),
    driver_cited: driverCited(values.driver_cited),
    cited_at: citedAtWall(values),
    hazmat_released: values.hazmat_released,
    in_construction_work_zone: values.in_work_zone,
    police_report_number: orNull(values.police_report_number),
    description: orNull(values.description),
  };
};
