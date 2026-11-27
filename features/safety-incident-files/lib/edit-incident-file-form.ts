import { z } from "zod";

import type { IncidentFileRead, IncidentFileUpdate } from "@/shared/api/generated/models";

/**
 * Edit a file (`PATCH /safety/incident-files/{uuid}`, `IncidentFileUpdate`,
 * handoff 45): the title, when and where, the owner and what the file is
 * about. Only changed fields are sent; an emptied one goes out as `null`
 * (it clears), except the title, which can't be emptied.
 */
export const TITLE_REQUIRED = "Give the file a title.";

export const editIncidentFileSchema = z.object({
  title: z.string().refine((value) => value.trim().length > 0, { message: TITLE_REQUIRED }),
  /** `YYYY-MM-DD` in the browser's time, `""` = no date. */
  occurredDate: z.string(),
  /** `HH:MM` in the browser's time, `""` = start of the day. */
  occurredTime: z.string(),
  place: z.string(),
  owner: z.string(),
  driver: z.string(),
  truck: z.string(),
  trailer: z.string(),
  load: z.string(),
});

export type EditIncidentFileValues = z.infer<typeof editIncidentFileSchema>;
export type EditIncidentFileField = keyof EditIncidentFileValues;

/**
 * What a crash file takes from its crash (handoff 45): shown read only and
 * never sent — changing one is the backend's 422 "Edit the crash for its date
 * and place."; the crash's own Edit changes them.
 */
export const CRASH_OWNED_FIELDS = [
  "occurredDate",
  "occurredTime",
  "place",
  "driver",
  "truck",
  "trailer",
  "load",
] as const satisfies readonly EditIncidentFileField[];

const pad = (n: number) => String(n).padStart(2, "0");

/** A stored timestamp as `YYYY-MM-DDTHH:MM` in the browser's time; `""` when unset or unreadable. */
export const toLocalDateTime = (iso: string | null | undefined): string => {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
};

/** A local day and time as the instant to store; `null` without a day (no time alone). */
export const fromLocalDateTime = (day: string, time: string): string | null => {
  if (!day) return null;
  const date = new Date(`${day}T${time || "00:00"}`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

/** The form as the file stands. */
export const incidentFileEditValues = (file: IncidentFileRead): EditIncidentFileValues => ({
  title: file.title ?? "",
  occurredDate: toLocalDateTime(file.occurred_at).slice(0, 10),
  occurredTime: toLocalDateTime(file.occurred_at).slice(11, 16),
  place: file.place ?? "",
  owner: file.owner?.uuid ?? "",
  driver: file.driver?.uuid ?? "",
  truck: file.truck?.uuid ?? "",
  trailer: file.trailer?.uuid ?? "",
  load: file.load?.uuid ?? "",
});

const LINKS = [
  ["owner", "owner_user_uuid"],
  ["driver", "driver_uuid"],
  ["truck", "truck_uuid"],
  ["trailer", "trailer_uuid"],
  ["load", "load_uuid"],
] as const satisfies readonly (readonly [EditIncidentFileField, keyof IncidentFileUpdate])[];

/**
 * Only what changed, `{}` when nothing did. For a crash file the six fields
 * the crash owns are never sent (only the title and the owner).
 */
export const toIncidentFileUpdate = (
  values: EditIncidentFileValues,
  before: EditIncidentFileValues,
  fileKind: string,
): IncidentFileUpdate => {
  const crashOwned = fileKind === "crash";
  const changed = (field: EditIncidentFileField) =>
    !(crashOwned && (CRASH_OWNED_FIELDS as readonly string[]).includes(field)) &&
    values[field].trim() !== before[field].trim();

  const body: IncidentFileUpdate = {};
  if (changed("title")) body.title = values.title.trim();
  if (changed("occurredDate") || changed("occurredTime")) {
    body.occurred_at = fromLocalDateTime(values.occurredDate, values.occurredTime);
  }
  if (changed("place")) body.place = values.place.trim() || null;
  for (const [field, key] of LINKS) {
    if (changed(field)) body[key] = values[field] || null;
  }
  return body;
};

/** The request field a backend sentence names → the form field it belongs on. */
const FIELD_PREFIXES: readonly (readonly [string, EditIncidentFileField])[] = [
  ["owner_user_uuid", "owner"],
  ["driver_uuid", "driver"],
  ["truck_uuid", "truck"],
  ["trailer_uuid", "trailer"],
  ["load_uuid", "load"],
  ["occurred_at", "occurredDate"],
];

/**
 * Where a refused edit's sentence goes (handoff 45): "Give the file a title."
 * on the title, "driver_uuid does not match …" / "owner_user_uuid is not a
 * member …" on their pickers, the 409 "That load already has a cargo file, IN-…"
 * on the load; anything else ("Edit the crash for its date and place.") is the
 * form's message (`null`).
 */
export const editErrorField = (detail: string): EditIncidentFileField | null => {
  if (detail === TITLE_REQUIRED) return "title";
  if (detail.startsWith("That load already has a cargo file")) return "load";
  const hit = FIELD_PREFIXES.find(([prefix]) => detail.startsWith(`${prefix} `));
  return hit ? hit[1] : null;
};

/** A 409's or 422's plain-sentence `detail`, as sent; `null` for anything else. */
export const refusalDetail = (error: unknown): string | null => {
  if (typeof error !== "object" || error === null) return null;
  const response = (error as { response?: { status?: number; data?: unknown } }).response;
  if (response?.status !== 409 && response?.status !== 422) return null;
  const detail = (response.data as { detail?: unknown } | undefined)?.detail;
  return typeof detail === "string" && detail.trim() ? detail.trim() : null;
};
