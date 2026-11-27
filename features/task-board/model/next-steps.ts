/**
 * A typed task's `next_steps` (what to do now, in order) and its `resolution`
 * (why it closed) — the readers the card's dialog draws them with.
 */
import { format, isThisYear, parseISO } from "date-fns";

import type { NextStepRead, ResolutionRead } from "@/shared/api/generated/models";
import { capitalize } from "@/shared/lib/format";

/** A record a step points at — `{owner_type, owner_uuid}` in the Notes vocabulary. */
export interface StepRecord {
  ownerType: string;
  ownerUuid: string;
}

/**
 * The org-relative page of a record (`/safety/inspection/<uuid>`), keyed by the
 * Notes `owner_type` vocabulary (plural: `inspections`, `drivers`, …; the
 * singular is accepted too). `null` for a type with no page of its own — the
 * step then shows as text. Links go through `ScopedLink`, which adds the org
 * and the company selection.
 */
const RECORD_SECTIONS: Readonly<Record<string, string>> = {
  inspections: "safety/inspection",
  inspection: "safety/inspection",
  claims: "safety/claims",
  claim: "safety/claims",
  crashes: "safety/crashes",
  crash: "safety/crashes",
  carrier_crashes: "safety/crashes",
  carrier_crash: "safety/crashes",
  disputes: "safety/disputes",
  dispute: "safety/disputes",
  safety_events: "safety/events",
  safety_event: "safety/events",
  events: "safety/events",
  incident_files: "safety/incident-files",
  incident_file: "safety/incident-files",
  drivers: "hr/drivers",
  driver: "hr/drivers",
  candidates: "hr/candidates",
  candidate: "hr/candidates",
  dispatchers: "hr/dispatchers",
  dispatcher: "hr/dispatchers",
  trucks: "fleet/trucks",
  truck: "fleet/trucks",
  trailers: "fleet/trailers",
  trailer: "fleet/trailers",
  issues: "fleet/issues",
  issue: "fleet/issues",
  work_orders: "fleet/work-orders",
  work_order: "fleet/work-orders",
  maintenance: "fleet/maintenance",
  loads: "loads",
  load: "loads",
  brokers: "customers/brokers",
  broker: "customers/brokers",
  vendors: "customers/vendors",
  vendor: "customers/vendors",
};

/**
 * Records whose page is a list with the record in a dialog (`?<param>=<uuid>`)
 * rather than a page of its own: a training assignment (coaching or lesson)
 * opens on Safety › Coaching & training.
 */
const RECORD_DIALOGS: Readonly<Record<string, { section: string; param: string }>> = {
  training_assignments: { section: "safety/coaching", param: "assignment" },
  training_assignment: { section: "safety/coaching", param: "assignment" },
  training: { section: "safety/coaching", param: "assignment" },
};

export function taskRecordPath(
  ownerType: string | null | undefined,
  ownerUuid: string | null | undefined,
): string | null {
  if (!ownerType || !ownerUuid) return null;
  const key = ownerType.trim().toLowerCase().replace(/-/g, "_");
  const dialog = RECORD_DIALOGS[key];
  if (dialog) return `/${dialog.section}?${dialog.param}=${encodeURIComponent(ownerUuid)}`;
  const section = RECORD_SECTIONS[key];
  return section ? `/${section}/${encodeURIComponent(ownerUuid)}` : null;
}

const readRecord = (value: unknown): StepRecord | null => {
  if (typeof value !== "object" || value === null) return null;
  const { owner_type, owner_uuid } = value as Record<string, unknown>;
  return typeof owner_type === "string" &&
    typeof owner_uuid === "string" &&
    owner_type &&
    owner_uuid
    ? { ownerType: owner_type, ownerUuid: owner_uuid }
    : null;
};

/** An `open_record` step's record. */
export const stepRecord = (step: Pick<NextStepRead, "record">): StepRecord | null =>
  readRecord(step.record);

/** An `upload_document` step's slot: the record holding it and the slot's key. */
export const stepDocumentSlot = (
  step: Pick<NextStepRead, "document_slot">,
): (StepRecord & { slotKey: string | null }) | null => {
  const record = readRecord(step.document_slot);
  if (!record) return null;
  const slotKey = (step.document_slot as Record<string, unknown>).slot_key;
  return { ...record, slotKey: typeof slotKey === "string" && slotKey ? slotKey : null };
};

/** Records whose detail page has a Documents tab (`?tab=documents`). */
const DOCUMENTS_TAB_OWNERS = new Set([
  "drivers",
  "driver",
  "trucks",
  "truck",
  "trailers",
  "trailer",
]);

/**
 * Where an `upload_document` step uploads: the record's Documents tab for a
 * driver, truck or trailer (the slot lives there), else the record's page.
 */
export function stepDocumentsPath(slot: StepRecord): string | null {
  const path = taskRecordPath(slot.ownerType, slot.ownerUuid);
  if (!path) return null;
  const owner = slot.ownerType.trim().toLowerCase();
  return DOCUMENTS_TAB_OWNERS.has(owner) ? `${path}?tab=documents` : path;
}

/** An `external_link` step's URL — only `http(s)`, never a `javascript:` one. */
export function stepExternalUrl(step: Pick<NextStepRead, "url">): string | null {
  const url = step.url?.trim();
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null;
  } catch {
    // Not an absolute URL — nothing to open.
    return null;
  }
}

/** A `call_action` step's endpoint, or `null` when the step names none. */
export function stepAction(
  step: Pick<NextStepRead, "method" | "path" | "requires">,
): { method: string; path: string; requires: string[] } | null {
  const path = step.path?.trim();
  if (!path) return null;
  return {
    method: step.method?.trim().toUpperCase() || "POST",
    path,
    requires: (step.requires ?? []).filter((key) => key.trim() !== ""),
  };
}

/**
 * `POST /api/v1/safety/training-assignments/{uuid}/result` — a `training` card's
 * "Record the lesson" / "Enter the quiz score" (safety handoff 15).
 */
const TRAINING_RESULT_PATH = /\/safety\/training-assignments\/([^/?#]+)\/result\/?$/;

/**
 * A `call_action` step that is better done on its record's own page than in
 * the generic step form — `null` for every other step. A lesson's result needs
 * how it was given (call / in person / an outside quiz's score), an optional
 * 0–100 score or else whether it went well; the generic form would make every
 * `requires` key a required text box. So the step opens the assignment's
 * dialog on Safety › Coaching & training (`?assignment=<uuid>`), which records
 * it with the real inputs.
 */
export function stepOpensPage(step: Pick<NextStepRead, "kind" | "path">): string | null {
  if (step.kind !== "call_action") return null;
  const match = step.path?.trim().match(TRAINING_RESULT_PATH);
  const uuid = match?.[1];
  return uuid ? taskRecordPath("training_assignments", uuid) : null;
}

/** "Nov 2" — with the year only when it isn't this one. */
const shortDay = (iso: string): string | null => {
  const date = parseISO(iso);
  if (Number.isNaN(date.getTime())) return null;
  return format(date, isThisYear(date) ? "MMM d" : "MMM d, yyyy");
};

/**
 * How the task closed, in one line: "Dismissed by Dana Ruiz on Nov 2" — the
 * person only when a person ran the transition (the system closes typed tasks
 * on its own too). The note is shown apart.
 */
export function resolutionLine(resolution: Pick<ResolutionRead, "label" | "by" | "at">): string {
  const who = resolution.by?.full_name?.trim();
  const day = resolution.at ? shortDay(resolution.at) : null;
  return [resolution.label, who ? `by ${who}` : null, day ? `on ${day}` : null]
    .filter(Boolean)
    .join(" ");
}

/** "Reason" from `reason`, "Certify" from `certify`, "Driver name" from `driver_name`. */
export const fieldLabel = (key: string): string => {
  const words = key.replace(/[_-]+/g, " ").trim();
  return words ? capitalize(words) : key;
};

/** How a step / transition form asks for one `requires` key. */
export type StepFieldInput =
  | { kind: "text"; label: string }
  | { kind: "long_text"; label: string }
  | { kind: "date"; label: string }
  | { kind: "driver"; label: string }
  | { kind: "choice"; label: string; options: ReadonlyArray<{ value: string; label: string }> };

const YES_NO = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
] as const;

/**
 * The input for a `requires` key. `requires` names keys only, so the keys the
 * backend's steps use today get their real input (checked against the stand's
 * OpenAPI): `driver_uuid` a driver picker (the crash's and the inspection
 * match's "Link the driver"), `driver_cited` yes / no (`TicketAnswer`), a
 * post-accident test's `status` done / not done (`PostAccidentTestUpdate`), the
 * match's `answer` a text box, a document's `expires_on` / `issued_on`
 * (`SlotDates`, "Correct the expiry date") a date picker. Any other key stays
 * a text field.
 */
export function stepFieldInput(key: string, actionPath?: string | null): StepFieldInput {
  switch (key) {
    case "driver_uuid":
      return { kind: "driver", label: "Driver" };
    case "driver_cited":
      return { kind: "choice", label: "Was the driver ticketed?", options: YES_NO };
    case "answer":
      return { kind: "long_text", label: "The driver's answer" };
    case "expires_on":
      return { kind: "date", label: "Expires on" };
    case "issued_on":
      return { kind: "date", label: "Issued on" };
    case "status":
      if (actionPath?.includes("/post-accident-tests/")) {
        return {
          kind: "choice",
          label: "Was the test done?",
          options: [
            { value: "done", label: "Done" },
            { value: "not_done", label: "Not done" },
          ],
        };
      }
      return { kind: "text", label: fieldLabel(key) };
    default:
      return { kind: "text", label: fieldLabel(key) };
  }
}
