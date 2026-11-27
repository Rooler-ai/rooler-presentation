import type { AssetRead } from "@/shared/api/generated/models";

/** `AssetRead.kind` is `string` on the wire ("truck" | "trailer") — narrowed here. */
export type AssetKind = "truck" | "trailer";

/** Flat row for the asset-ledger table. */
export interface AssetRow {
  id: string;
  uuid: string;
  kind: AssetKind;
  unitNumber: string;
  make: string | null;
  model: string | null;
  year: number | null;
  vin: string | null;
  status: string | null;
  ownershipType: string | null;
  ownerName: string | null;
  financeType: string | null;
  lenderName: string | null;
  monthlyPayment: string | null;
  /** Earliest pending due date on the active finance agreement; null once it's finished. */
  nextDueDate: string | null;
  /** Set when the active agreement has a payment past its due date. */
  isOverdue: boolean;
  directCostTotal: string | null;
}

export const mapAssetToRow = (asset: AssetRead): AssetRow => ({
  id: asset.uuid,
  uuid: asset.uuid,
  kind: asset.kind as AssetKind,
  unitNumber: asset.unit_number,
  make: asset.make ?? null,
  model: asset.model ?? null,
  year: asset.year ?? null,
  vin: asset.vin ?? null,
  status: asset.status ?? null,
  ownershipType: asset.ownership?.ownership_type ?? null,
  ownerName: asset.ownership?.owner_name ?? null,
  financeType: asset.finance?.finance_type ?? null,
  lenderName: asset.finance?.lender_name ?? null,
  monthlyPayment: asset.finance?.monthly_payment ?? null,
  nextDueDate: asset.finance?.next_due_date ?? null,
  isOverdue: (asset.finance?.payments_overdue ?? 0) > 0,
  directCostTotal: asset.direct_cost.total ?? null,
});
