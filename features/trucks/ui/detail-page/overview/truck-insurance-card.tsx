"use client";

import {
  insuranceBoardHref,
  UnitCoverages,
  useCanReadCoverages,
} from "@/entities/insurance-coverage";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconShield02 } from "@/shared/ui/icons";

import { useTruckInsuranceCoveragesQuery } from "../../../hooks/use-truck-insurance-coverages";
import { OverviewCard } from "./overview-card";
import { useScopeKey } from "@/shared/tenancy";

function InsuranceCardBody({ truckUuid, isPool }: { truckUuid: string; isPool: boolean }) {
  const { data, isPending, isError } = useTruckInsuranceCoveragesQuery(truckUuid);
  return (
    <UnitCoverages
      data={data}
      isPending={isPending}
      isError={isError}
      unit="truck"
      isPool={isPool}
    />
  );
}

/**
 * The truck on each of the company's coverages (§55, `GET /trucks/{uuid}/
 * insurance/coverages`): the coverage, insurer and policy number, a pill for
 * where the truck stands (on the policy, all owned, waiting for the insurer,
 * not on the policy, removed, terms not set) and under it the open notice's
 * message and due date or the schedule it was seen on. "Open in Insurance"
 * goes to the Notices tab while a notice is open, else Policies.
 * Hidden without `fleet_insurance:read`; a failed load is one
 * quiet line.
 */
export function TruckInsuranceCard({
  truckUuid,
  isPool = false,
}: {
  truckUuid: string;
  /** In the organization's pool: no company, so no policy covers it. */
  isPool?: boolean;
}) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.FLEET_INSURANCE_READ);
  const canReadCoverages = useCanReadCoverages();
  const { data } = useTruckInsuranceCoveragesQuery(truckUuid);
  if (!canRead || !scopeKey) return null;

  return (
    <OverviewCard
      icon={IconShield02}
      title="Insurance"
      headerAction={
        // Empty: the empty state carries the button instead.
        data && data.length > 0 ? (
          <Button asChild variant="outline" className="h-8 px-3">
            <ScopedLink href={insuranceBoardHref(data, { canReadCoverages })}>
              Open in Insurance
            </ScopedLink>
          </Button>
        ) : undefined
      }
    >
      <InsuranceCardBody truckUuid={truckUuid} isPool={isPool} />
    </OverviewCard>
  );
}
