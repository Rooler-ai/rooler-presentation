"use client";

import { useState } from "react";

import { FilesSection, type OwnerType } from "@/features/files";
import type { VehicleFinanceRead, VehicleOwnershipRead } from "@/shared/api/generated/models";
import { formatDate, formatMiles, formatMoney, titleCase } from "@/shared/lib/format";
import { OWNERSHIP_TYPE_LABELS } from "@/shared/lib/vehicle-ownership";
import { DetailSideCard, DetailSideCardRow } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";

import { useCanEditVehicle } from "../hooks/use-can-edit-vehicle";
import type { FinanceVehicleKind } from "../hooks/use-vehicle-recurring-charges-query";
import { EditFinancingDialog } from "./edit-financing-dialog";

const EMPTY = "—";

/** The card's labels run to "Engine hrs (at purchase) :" — 172px in Figma. */
const LABEL_WIDTH = "w-[172px]";

/**
 * "Finances" card of the Finances tab's rail (Figma 1749:125912 for trucks,
 * 2044:165030 for trailers): the vehicle's purchase and financing terms as
 * label → value rows.
 *
 * Ownership and purchase figures come from the vehicle's `VehicleOwnership`
 * record, the financing ones from its `/finance` endpoint. Five rows have no
 * field on either (BAC-312) — Category, engine hours at purchase, security
 * deposit, previously paid amount and the liability balance — and hold `—`
 * until it ships rather than showing a made-up figure.
 */
function VehicleFinanceSummaryCard({
  vehicle,
  vehicleUuid,
  ownership,
  finance,
  isPool,
}: {
  vehicle: FinanceVehicleKind;
  vehicleUuid: string;
  ownership: VehicleOwnershipRead | null | undefined;
  finance: VehicleFinanceRead | null | undefined;
  /** In the unassigned pool — the financing save generates the payment schedule, which 409s there. */
  isPool: boolean;
}) {
  const [editOpen, setEditOpen] = useState(false);
  const canEdit = useCanEditVehicle(vehicle);

  return (
    <DetailSideCard
      title="Finances"
      action={
        canEdit && !isPool ? (
          <Button type="button" size="sm" variant="outline" onClick={() => setEditOpen(true)}>
            Edit
          </Button>
        ) : null
      }
    >
      {isPool ? (
        <p className="text-sm/5 font-medium text-label-tertiary">
          In the unassigned pool — assign the vehicle to a company to edit its financing.
        </p>
      ) : null}
      <EditFinancingDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        vehicle={vehicle}
        vehicleUuid={vehicleUuid}
        ownership={ownership}
        finance={finance}
      />
      <DetailSideCardRow label="Ownership :" labelClassName={LABEL_WIDTH}>
        {ownership ? OWNERSHIP_TYPE_LABELS[ownership.ownership_type] : EMPTY}
      </DetailSideCardRow>
      {/* No finance record *is* the "not financed" state — there is no `none`
          finance type — so an absent row reads as an empty purchase type. */}
      <DetailSideCardRow label="Purchase type :" labelClassName={LABEL_WIDTH}>
        {finance ? titleCase(finance.finance_type) : EMPTY}
      </DetailSideCardRow>
      <DetailSideCardRow label="Category :" labelClassName={LABEL_WIDTH}>
        {EMPTY}
      </DetailSideCardRow>
      <DetailSideCardRow label="Payee/Vendor :" labelClassName={LABEL_WIDTH}>
        {finance?.vendor?.name || EMPTY}
      </DetailSideCardRow>
      <DetailSideCardRow label="Purchase date :" labelClassName={LABEL_WIDTH}>
        {formatDate(ownership?.purchase_date)}
      </DetailSideCardRow>
      <DetailSideCardRow label="Finance end date :" labelClassName={LABEL_WIDTH}>
        {formatDate(finance?.end_date)}
      </DetailSideCardRow>
      <DetailSideCardRow label="Odometer (at purchase) :" labelClassName={LABEL_WIDTH}>
        {formatMiles(ownership?.acquisition_odometer)}
      </DetailSideCardRow>
      <DetailSideCardRow label="Engine hrs (at purchase) :" labelClassName={LABEL_WIDTH}>
        {EMPTY}
      </DetailSideCardRow>
      <DetailSideCardRow label="Equipment price :" labelClassName={LABEL_WIDTH}>
        {formatMoney(ownership?.purchase_price)}
      </DetailSideCardRow>
      <DetailSideCardRow label="Depreciated value :" labelClassName={LABEL_WIDTH}>
        {formatMoney(ownership?.depreciation_amount)}
      </DetailSideCardRow>
      <DetailSideCardRow label="Down payment :" labelClassName={LABEL_WIDTH}>
        {formatMoney(finance?.down_payment)}
      </DetailSideCardRow>
      <DetailSideCardRow label="Security deposit :" labelClassName={LABEL_WIDTH}>
        {EMPTY}
      </DetailSideCardRow>
      <DetailSideCardRow label="Prev paid amount :" labelClassName={LABEL_WIDTH}>
        {EMPTY}
      </DetailSideCardRow>
      {/* Money still owed reads in red in the design (Figma 1781:126987). */}
      <DetailSideCardRow label="Liability balance :" labelClassName={LABEL_WIDTH}>
        <span className="text-accent-red">{EMPTY}</span>
      </DetailSideCardRow>
    </DetailSideCard>
  );
}

/**
 * Right rail of the Finances tab (Figma 1749:125911): the Finances card over
 * the vehicle's file folders. This tab keeps its own rail — the Main tab's
 * details / AI insights / notes sidebar is not shown here.
 *
 * TEMPORARY OWNER: the block reads the vehicle's own owner type, so it shows
 * the SAME folders as the Main sidebar's Files pill and the Documents tab —
 * every file on the vehicle, not just the finance paperwork. Finance-scoped
 * files are getting their own owner type (`finance`/`finances`) on the backend;
 * swap the `ownerType` passed in the moment it ships (it also needs adding to
 * the `OwnerType` union in `features/files/api/files.ts`).
 */
export function VehicleFinanceSidebar({
  ownerType,
  ownerUuid,
  ownership,
  finance,
  isPool = false,
}: {
  ownerType: OwnerType;
  ownerUuid: string;
  ownership: VehicleOwnershipRead | null | undefined;
  finance: VehicleFinanceRead | null | undefined;
  /** See `VehicleFinancesTab` — hides the financing Edit for a pool vehicle. */
  isPool?: boolean;
}) {
  const vehicle: FinanceVehicleKind = ownerType === "trucks" ? "truck" : "trailer";

  return (
    <div className="flex flex-col gap-1">
      <VehicleFinanceSummaryCard
        vehicle={vehicle}
        vehicleUuid={ownerUuid}
        isPool={isPool}
        ownership={ownership}
        finance={finance}
      />
      {/* Not a `DetailSideCard`: the design gives this one no divider under its
          title (Figma 1781:126892), the folder cards start right below it. */}
      <section className="flex flex-1 flex-col gap-3 bg-surface px-4 pt-3 pb-4">
        <h3 className="text-lg/6 font-semibold text-label">Files</h3>
        <FilesSection ownerType={ownerType} ownerUuid={ownerUuid} variant="compact" />
      </section>
    </div>
  );
}
