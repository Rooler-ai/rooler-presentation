/**
 * Record ⇄ form-values mapper and Save-time diff builder for the issue detail
 * page's edit mode — same convention as `features/work-orders/lib/
 * work-order-edit-forms.ts`, with the coordinate pair handled specially.
 */

import type { EditIssueDetailFormValues, IssueLocationFormValues } from "@/shared/schemas";

import { IssueStatusEnum, type IssueRead, type IssueUpdate } from "../model/types";

/** Only the two fields the pin helpers read — callers pass the whole issue. */
export type IssueLocationCoords = Pick<IssueRead, "latitude" | "longitude">;

/**
 * Whether the issue has a usable pin. Both halves or nothing: the backend
 * stores them as a pair, and repair-shop search 400s ("Issue has no location
 * set") unless both are present.
 */
export const hasIssuePin = (issue: IssueLocationCoords | null | undefined): boolean =>
  issue?.latitude != null &&
  issue.longitude != null &&
  Number.isFinite(issue.latitude) &&
  Number.isFinite(issue.longitude);

/**
 * The draft's two string halves as numbers — or null unless BOTH parse.
 *
 * The map on the detail page frames the DRAFT pin while editing, so it needs the
 * half-typed form values as coordinates. Both-or-neither is the same rule the
 * API enforces: half a pin is not a place, and framing a camera on one half
 * would put the marker on the equator or the prime meridian.
 */
export const draftPinCoords = (
  latitude: string,
  longitude: string,
): { latitude: number; longitude: number } | null => {
  const lat = latitude.trim();
  const lng = longitude.trim();
  if (!lat || !lng) return null;
  const parsedLat = Number(lat);
  const parsedLng = Number(lng);
  if (!Number.isFinite(parsedLat) || !Number.isFinite(parsedLng)) return null;
  return { latitude: parsedLat, longitude: parsedLng };
};

export const toIssueLocationFormValues = (issue: IssueLocationCoords): IssueLocationFormValues => ({
  latitude: issue.latitude == null ? "" : String(issue.latitude),
  longitude: issue.longitude == null ? "" : String(issue.longitude),
});

/** Seeds the whole edit form from the stored issue. */
export const toIssueEditFormValues = (issue: IssueRead): EditIssueDetailFormValues => ({
  title: issue.title ?? "",
  status: issue.status ?? IssueStatusEnum.open,
  note: issue.note ?? "",
  unit_type: issue.trailer ? "trailer" : "truck",
  unit_uuid: issue.trailer?.uuid ?? issue.truck?.uuid ?? "",
  assignee_uuid: issue.assignee?.uuid ?? "",
  driver_uuid: issue.driver?.uuid ?? "",
  procedure_category_uuid: issue.procedure_category?.uuid ?? "",
  procedure_uuid: issue.procedure?.uuid ?? "",
  work_order_uuid: issue.work_order?.uuid ?? "",
  due_date: issue.due_date ? issue.due_date.slice(0, 10) : "",
  ...toIssueLocationFormValues(issue),
});

const orNull = (value: string): string | null => (value.trim() ? value.trim() : null);

/**
 * Save diff — only what actually changed, so a Save that touched one field does
 * not rewrite the rest of the record with values the user never looked at.
 *
 * Two fields break the field-by-field rule on purpose:
 *  - `truck_uuid` / `trailer_uuid` are one choice in the draft, so switching
 *    the unit type has to null the counterpart in the same PATCH or the API
 *    422s on seeing both.
 *  - `latitude` / `longitude` travel as a pair — `{ lat, lng }` to move the
 *    pin, `{ null, null }` to clear it. The API rejects half a coordinate, so
 *    they are emitted atomically rather than trusting the form never to
 *    desynchronise them.
 */
export const diffIssueEditValues = (
  issue: IssueRead,
  values: EditIssueDetailFormValues,
): IssueUpdate => {
  const source = toIssueEditFormValues(issue);
  const patch: IssueUpdate = {};

  if (values.title.trim() !== source.title) patch.title = values.title.trim();
  if (values.status !== source.status) patch.status = values.status;
  if (values.note !== source.note) patch.note = orNull(values.note);
  if (values.assignee_uuid !== source.assignee_uuid)
    patch.assignee_uuid = orNull(values.assignee_uuid);
  if (values.driver_uuid !== source.driver_uuid) patch.driver_uuid = orNull(values.driver_uuid);
  if (values.procedure_category_uuid !== source.procedure_category_uuid) {
    patch.procedure_category_uuid = orNull(values.procedure_category_uuid);
  }
  if (values.procedure_uuid !== source.procedure_uuid) {
    patch.procedure_uuid = orNull(values.procedure_uuid);
  }
  if (values.work_order_uuid !== source.work_order_uuid) {
    patch.work_order_uuid = orNull(values.work_order_uuid);
  }
  if (values.due_date !== source.due_date) patch.due_date = orNull(values.due_date);

  if (values.unit_type !== source.unit_type || values.unit_uuid !== source.unit_uuid) {
    patch.truck_uuid = values.unit_type === "truck" ? orNull(values.unit_uuid) : null;
    patch.trailer_uuid = values.unit_type === "trailer" ? orNull(values.unit_uuid) : null;
  }

  const latitude = values.latitude.trim();
  const longitude = values.longitude.trim();
  if (latitude !== source.latitude || longitude !== source.longitude) {
    // The schema's refine has already rejected half a pair, so an empty
    // latitude here means the operator cleared the pin.
    if (latitude === "" || longitude === "") {
      patch.latitude = null;
      patch.longitude = null;
    } else {
      patch.latitude = Number(latitude);
      patch.longitude = Number(longitude);
    }
  }

  return patch;
};

/** Nothing to PATCH — Save just leaves edit mode. */
export const isEmptyIssuePatch = (patch: IssueUpdate): boolean => Object.keys(patch).length === 0;

/** Did this Save clear the pin? Worth a confirm — shop search depends on it. */
export const patchClearsIssuePin = (patch: IssueUpdate): boolean =>
  "latitude" in patch && patch.latitude == null;
