"use client";

import { useQuery } from "@tanstack/react-query";

import { sopHref, sopKeys } from "@/entities/sop";
import { sopLibraryDriverSopAcknowledgments } from "@/shared/api/generated/sop-library/sop-library";
import { cn } from "@/shared/lib/cn";
import { isUuid } from "@/shared/lib/uuid";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";
import { ScopedLink } from "@/shared/ui";
import { DetailPageSection } from "@/shared/ui/detail";
import { DetailSkeleton } from "@/shared/ui/detail-shell";

import { driverPolicyState } from "../model/driver-policies";

export type DriverPoliciesSectionProps = {
  driverUuid: string;
};

/**
 * "Policies" on the driver's Safety tab (backend handoff safety 21):
 * `GET /core/sops/by-driver/{uuid}` (`driver:read`) — each SOP that applies
 * to the driver, the version in effect and where their acknowledgment
 * stands. Keyed under the SOP library's keys, so whatever refreshes the
 * library (a publish, an acknowledgment) reaches it. The caller gates it on
 * `SOP_LIBRARY_ENABLED`; without `driver:read` it renders nothing.
 */
export function DriverPoliciesSection({ driverUuid }: DriverPoliciesSectionProps) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.DRIVER_READ);
  const { data, isLoading } = useQuery({
    queryKey: sopKeys.sub(scopeKey, "by-driver", driverUuid),
    queryFn: () => sopLibraryDriverSopAcknowledgments(driverUuid),
    enabled: canRead && Boolean(scopeKey) && isUuid(driverUuid),
  });

  if (!canRead) return null;

  return (
    <DetailPageSection title="Policies">
      {isLoading ? (
        <DetailSkeleton rows={3} />
      ) : !data?.length ? (
        <p className="text-sm text-label-secondary">No policies apply to this driver.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {data.map((policy) => {
            const state = driverPolicyState(policy);
            return (
              <li
                key={policy.sop_uuid}
                className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2 text-sm"
              >
                <span className="flex min-w-0 items-baseline gap-2">
                  <ScopedLink
                    href={sopHref(policy.sop_uuid)}
                    className="truncate font-medium text-label hover:underline"
                  >
                    {policy.title}
                  </ScopedLink>
                  <span className="shrink-0 text-label-tertiary">Version {policy.version}</span>
                </span>
                <span
                  className={cn(
                    "shrink-0",
                    state.tone === "overdue" ? "text-accent-red" : "text-label-secondary",
                  )}
                >
                  {state.text}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </DetailPageSection>
  );
}
