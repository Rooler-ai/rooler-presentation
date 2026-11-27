"use client";

import { useVendorDetailQuery } from "@/entities/vendor";
import { HrReferralsTable } from "@/features/drivers";
import {
  VendorOwnerContractCard,
  VendorOwnerContractsSection,
} from "@/features/hr-owner-contracts";
import { PERMISSIONS, useCan } from "@/shared/rbac";

export type VendorHrTabProps = {
  vendorUuid: string;
};

/**
 * HR tab of the vendor detail page (Figma 4081:90168): Contract history and
 * Referrals in the main column, beside a 412px Contract rail.
 *
 * The Figma frame opens with a referral summary strip (Referral payout /
 * Referrals / Feedback given / Unacknowledged). It is left out entirely until
 * the backend ships its dedicated endpoint.
 *
 * Each block renders only for a member who may read its domain — the tab is
 * shown for either permission, and a section the member cannot read would
 * otherwise say "none" while the vendor has records.
 *
 * Contracts are the vendor's owner contracts. Referrals belong to a *person*
 * and filter on the referrer's **user** uuid — `VendorRead.user_uuid`, the
 * organization user the vendor is linked to (an owner-operator with the app).
 * A vendor without a login has no referrals to show: the table stays empty.
 */
export function VendorHrTab({ vendorUuid }: VendorHrTabProps) {
  const canReadOwnerContracts = useCan(PERMISSIONS.OWNER_CONTRACTS_READ);
  const canReadReferrals = useCan(PERMISSIONS.REFERRAL_REWARD_READ);
  // Same key as the page's own fetch — read from cache for the linked user.
  const { data: vendor } = useVendorDetailQuery(vendorUuid);

  return (
    // `xl` is the breakpoint the vendor page turns on (see its Main tab):
    // below it the rail stacks and the tab scrolls as a whole.
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-1 bg-surface-secondary xl:flex-row xl:overflow-hidden">
      <div className="flex min-w-0 flex-col gap-1 xl:min-h-0 xl:flex-1 xl:overflow-y-auto">
        {canReadOwnerContracts ? <VendorOwnerContractsSection vendorUuid={vendorUuid} /> : null}
        {canReadReferrals ? (
          <HrReferralsTable
            userUuid={vendor?.user_uuid ?? null}
            tableId={`vendor-hr-referrals-${vendorUuid}`}
          />
        ) : null}
      </div>

      {canReadOwnerContracts ? (
        <aside className="w-full shrink-0 xl:min-h-0 xl:w-[412px] xl:overflow-y-auto">
          <VendorOwnerContractCard vendorUuid={vendorUuid} />
        </aside>
      ) : null}
    </div>
  );
}
