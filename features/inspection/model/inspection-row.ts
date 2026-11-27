import type { CompanySummary, InspectionListItem } from "@/shared/api/generated/models";

export interface InspectionRow {
  uuid: string;
  reportNumber: string | null;
  /** The owning company — the Company column under a several-company selection. */
  company: CompanySummary | null;
  firstDriver: string | null;
  firstDriverUuid: string | null;
  secondDriver: string | null;
  secondDriverUuid: string | null;
  truck: string | null;
  truckUuid: string | null;
  trailer: string | null;
  trailerUuid: string | null;
  load: string | null;
  loadUuid: string | null;
  type: string;
  frequency: string | null;
  inspectionDate: string | null;
  dueDate: string | null;
  expires: string | null;
  city: string | null;
  state: string | null;
  total: string | null;
  /** Full source item — used to prefill the edit form without a refetch. */
  raw: InspectionListItem;
}

export function mapInspectionToRow(i: InspectionListItem): InspectionRow {
  return {
    uuid: i.uuid,
    reportNumber: i.report_number ?? null,
    company: i.company ?? null,
    firstDriver: i.first_driver?.full_name ?? null,
    firstDriverUuid: i.first_driver?.uuid ?? null,
    secondDriver: i.second_driver?.full_name ?? null,
    secondDriverUuid: i.second_driver?.uuid ?? null,
    truck: i.truck?.truck_number ?? null,
    truckUuid: i.truck?.uuid ?? null,
    trailer: i.trailer?.trailer_number ?? null,
    trailerUuid: i.trailer?.uuid ?? null,
    load: i.load?.load_number ?? null,
    loadUuid: i.load?.uuid ?? null,
    type: i.type,
    frequency: i.frequency ?? null,
    inspectionDate: i.inspection_date ?? null,
    dueDate: i.due_date ?? null,
    expires: i.expires ?? null,
    city: i.city ?? null,
    state: i.state ?? null,
    total: i.total ?? null,
    raw: i,
  };
}
