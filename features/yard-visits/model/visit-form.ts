import { format, parseISO } from "date-fns";

import type {
  YardVisitCreate,
  YardVisitCreatePurpose,
  YardVisitRead,
  YardVisitUpdate,
  YardVisitUpdatePurpose,
} from "@/shared/api/generated/models";
import type { YardVisitFormValues } from "@/shared/schemas";

/** `2026-11-09T14:30:00Z` → the viewer's `YYYY-MM-DDTHH:MM` for `DateTimeField`. */
export const isoToLocalInput = (iso: string): string => format(parseISO(iso), "yyyy-MM-dd'T'HH:mm");

export const localInputToIso = (local: string): string => new Date(local).toISOString();

export const yardVisitFormDefaults = (companyUuid: string): YardVisitFormValues => ({
  company_uuid: companyUuid,
  driver_uuid: "",
  purpose: "",
  planned_at: "",
  yard_uuid: "",
  location_text: "",
  truck_uuid: "",
  trailer_uuid: "",
  new_truck_uuid: "",
  return_on: "",
  comment: "",
});

export const yardVisitFormValues = (visit: YardVisitRead): YardVisitFormValues => ({
  company_uuid: visit.company.uuid,
  driver_uuid: visit.driver.uuid,
  purpose: visit.purpose,
  planned_at: isoToLocalInput(visit.planned_at),
  yard_uuid: visit.yard?.uuid ?? "",
  location_text: visit.location_text ?? "",
  truck_uuid: visit.truck?.uuid ?? "",
  trailer_uuid: visit.trailer?.uuid ?? "",
  new_truck_uuid: visit.new_truck?.uuid ?? "",
  return_on: visit.return_on ?? "",
  comment: visit.comment ?? "",
});

const orNull = (value: string): string | null => value.trim() || null;

/** A new truck and a return date only mean something for their own purpose. */
const newTruckOf = (values: YardVisitFormValues) =>
  values.purpose === "truck_change" ? values.new_truck_uuid : "";
const returnOnOf = (values: YardVisitFormValues) =>
  values.purpose === "vacation_drop_off" ? values.return_on : "";

/** The body without `company_uuid` (added by `withCompanyUuid`). A picked yard beats typed text. */
export const yardVisitCreateBody = (values: YardVisitFormValues): YardVisitCreate => ({
  driver_uuid: values.driver_uuid,
  purpose: values.purpose as YardVisitCreatePurpose,
  planned_at: localInputToIso(values.planned_at),
  yard_uuid: orNull(values.yard_uuid),
  location_text: values.yard_uuid ? null : orNull(values.location_text),
  truck_uuid: orNull(values.truck_uuid),
  trailer_uuid: orNull(values.trailer_uuid),
  new_truck_uuid: orNull(newTruckOf(values)),
  return_on: orNull(returnOnOf(values)),
  comment: orNull(values.comment),
});

/**
 * What changed, nothing else. The yard and the location travel together: the
 * server replaces both whenever either is sent, so sending one alone would
 * clear the other.
 */
export const yardVisitUpdateBody = (
  values: YardVisitFormValues,
  visit: YardVisitRead,
): YardVisitUpdate => {
  const before = yardVisitFormValues(visit);
  const body: YardVisitUpdate = {};
  if (values.purpose !== before.purpose) body.purpose = values.purpose as YardVisitUpdatePurpose;
  if (values.planned_at !== before.planned_at) body.planned_at = localInputToIso(values.planned_at);
  if (values.yard_uuid !== before.yard_uuid || values.location_text !== before.location_text) {
    body.yard_uuid = orNull(values.yard_uuid);
    body.location_text = values.yard_uuid ? null : orNull(values.location_text);
  }
  if (values.truck_uuid !== before.truck_uuid) body.truck_uuid = orNull(values.truck_uuid);
  if (values.trailer_uuid !== before.trailer_uuid) body.trailer_uuid = orNull(values.trailer_uuid);
  if (newTruckOf(values) !== before.new_truck_uuid)
    body.new_truck_uuid = orNull(newTruckOf(values));
  if (returnOnOf(values) !== before.return_on) body.return_on = orNull(returnOnOf(values));
  if (values.comment !== before.comment) body.comment = orNull(values.comment);
  return body;
};
