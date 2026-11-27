import type { ClaimRead as SafetyClaim, CompanySummary } from "@/shared/api/generated/models";

export interface ClaimRow {
  uuid: string;
  claimId: string;
  /** The owning company — the Company column under a several-company selection. */
  company: CompanySummary | null;
  claimType: string;
  /**
   * The list's amount (`amount`, handoff 30): our cost on a driver injury, what
   * we're recovering on a recovery claim, else the amount claimed.
   */
  amount: number | null;
  /** "Paid by workers' comp" / "To recover" / "Claimed". */
  amountLabel: string | null;
  stage: string;
  /** The stage's name — a claim with its own stages shows its current one. */
  stageLabel: string | null;
  status: string;
  incidentDate: string | null;
  nextActionDate: string | null;
  lat: number | null;
  lng: number | null;
  locationLabel: string | null;
  truck: string | null;
  truckUuid: string | null;
  trailer: string | null;
  trailerUuid: string | null;
  firstDriver: string | null;
  firstDriverUuid: string | null;
  secondDriver: string | null;
  secondDriverUuid: string | null;
}

const toNumber = (value: string | null | undefined): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

export function mapApiClaimToRow(c: SafetyClaim): ClaimRow {
  return {
    uuid: c.uuid,
    claimId: c.claim_id ?? "",
    company: c.company ?? null,
    claimType: c.claim_type ?? "",
    amount: toNumber(c.amount ?? c.amount_claimed),
    amountLabel: c.amount_label ?? null,
    stage: c.stage ?? "",
    stageLabel: c.stage_label ?? null,
    status: c.status ?? "",
    incidentDate: c.incident_date,
    nextActionDate: c.next_action_date ?? null,
    lat: c.lat ?? null,
    lng: c.lng ?? null,
    locationLabel: c.full_address ?? null,
    truck: c.truck?.truck_number ?? null,
    truckUuid: c.truck?.uuid ?? null,
    trailer: c.trailer?.trailer_number ?? null,
    trailerUuid: c.trailer?.uuid ?? null,
    firstDriver: c.first_driver?.full_name ?? null,
    firstDriverUuid: c.first_driver?.uuid ?? null,
    secondDriver: c.second_driver?.full_name ?? null,
    secondDriverUuid: c.second_driver?.uuid ?? null,
  };
}
