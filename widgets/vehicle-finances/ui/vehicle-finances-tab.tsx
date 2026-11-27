"use client";

import type { OwnerType } from "@/features/files";
import type { VehicleFinanceRead, VehicleOwnershipRead } from "@/shared/api/generated/models";
import { DetailSkeleton } from "@/shared/ui/detail-shell";

import { PaymentsHistorySection } from "./payments-history-section";
import { RecurringChargesSection } from "./recurring-charges-section";
import { ScheduledPaymentsSection } from "./scheduled-payments-section";
import { VehicleFinanceSidebar } from "./vehicle-finance-sidebar";

/**
 * `finance?.uuid` alone can't tell "still loading" (`undefined`) apart from
 * "resolved to not financed" (`null`) — both collapse to `undefined` through
 * optional chaining, which is exactly the distinction the schedule sections
 * need to pick their empty-state copy.
 */
const financeUuid = (finance: VehicleFinanceRead | null | undefined): string | null | undefined => {
  if (finance === undefined) return undefined;
  return finance?.uuid ?? null;
};

export type VehicleFinancesTabProps = {
  /** Which vehicle's files the rail lists — `"trucks"` or `"trailers"`. */
  ownerType: OwnerType;
  ownerUuid: string;
  ownership: VehicleOwnershipRead | null | undefined;
  finance: VehicleFinanceRead | null | undefined;
  /** The owning record is still loading — render the skeleton instead. */
  isLoading?: boolean;
  /**
   * The vehicle is in the organization's unassigned pool: it has no company,
   * so no policy covers it, and the payment-schedule generate answers 409
   * there, so that entry point hides and says why (reads keep working).
   */
  isPool?: boolean;
};

/**
 * Finances tab of a vehicle detail page (Figma 1749:125908 for trucks,
 * 2044:165030 for trailers — the same frame): the
 * scheduled-payments / recurring-charges / payments-history tables, beside a
 * 412px rail holding the Finances card and the vehicle's files.
 *
 * Insurance is not here: it is the Main tab's card and Fleet › Insurance. Five rows of the Finances card (Category, engine hours at
 * purchase, security deposit, previously paid amount, liability balance)
 * still have no backend field (BAC-312, narrowed) and render `—`.
 * The three tables are wired: scheduled/history split one
 * `GET /vehicle-finance/{uuid}/payments` schedule by status client-side,
 * recurring charges come from the AP feature's vehicle-scoped list.
 */
export function VehicleFinancesTab({
  ownerType,
  ownerUuid,
  ownership,
  finance,
  isLoading = false,
  isPool = false,
}: VehicleFinancesTabProps) {
  if (isLoading) {
    return (
      <div className="p-4">
        <DetailSkeleton rows={8} />
      </div>
    );
  }

  const vehicle = ownerType === "trucks" ? "truck" : "trailer";

  return (
    // Two independent scroll regions from `lg` up, like the Main tab's body and
    // sidebar: the Finances card stays in view while the tables beside it are
    // scrolled. Stacked below `lg` it is one column in the same order.
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-1 overflow-y-auto bg-surface-secondary lg:flex-row lg:overflow-hidden">
      <div className="flex min-w-0 flex-col gap-1 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
        <ScheduledPaymentsSection vehicle={vehicle} financeUuid={financeUuid(finance)} />
        <RecurringChargesSection vehicle={vehicle} vehicleUuid={ownerUuid} />
        <PaymentsHistorySection vehicle={vehicle} financeUuid={financeUuid(finance)} />
      </div>

      <div className="flex min-w-0 flex-col gap-1 lg:min-h-0 lg:w-[412px] lg:shrink-0 lg:overflow-y-auto">
        <VehicleFinanceSidebar
          ownerType={ownerType}
          ownerUuid={ownerUuid}
          ownership={ownership}
          finance={finance}
          isPool={isPool}
        />
      </div>
    </div>
  );
}
