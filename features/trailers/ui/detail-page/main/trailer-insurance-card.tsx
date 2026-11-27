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

import { useTrailerInsuranceCoveragesQuery } from "../../../hooks/use-trailer-insurance-coverages";
import { useScopeKey } from "@/shared/tenancy";

function InsuranceCardBody({ trailerUuid, isPool }: { trailerUuid: string; isPool: boolean }) {
  const { data, isPending, isError } = useTrailerInsuranceCoveragesQuery(trailerUuid);
  return (
    <UnitCoverages
      data={data}
      isPending={isPending}
      isError={isError}
      unit="trailer"
      isPool={isPool}
    />
  );
}

/**
 * The trailer on each of the company's coverages (§55, `GET /trailers/{uuid}/
 * insurance/coverages`), in the truck overview cards' round-icon frame: the
 * coverage, insurer and policy number, a pill for where the trailer stands and
 * under it the open notice's message and due date or the schedule it was seen
 * on. "Open in Insurance" goes to the Notices tab while a notice is open, else
 * Policies. Hidden without `fleet_insurance:read`; a
 * failed load is one quiet line.
 */
export function TrailerInsuranceCard({
  trailerUuid,
  isPool = false,
}: {
  trailerUuid: string;
  /** In the organization's pool: no company, so no policy covers it. */
  isPool?: boolean;
}) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.FLEET_INSURANCE_READ);
  const canReadCoverages = useCanReadCoverages();
  const { data } = useTrailerInsuranceCoveragesQuery(trailerUuid);
  if (!canRead || !scopeKey) return null;

  return (
    <section className="flex flex-col gap-3 bg-surface p-3">
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-tertiary">
          <IconShield02 className="size-5 text-label" aria-hidden="true" />
        </span>
        <h3 className="text-lg/6 font-semibold text-label">Insurance</h3>
        {/* Empty: the empty state carries the button instead. */}
        {data && data.length > 0 ? (
          <Button asChild variant="outline" className="ml-auto h-8 shrink-0 px-3">
            <ScopedLink href={insuranceBoardHref(data, { canReadCoverages })}>
              Open in Insurance
            </ScopedLink>
          </Button>
        ) : null}
      </div>
      <InsuranceCardBody trailerUuid={trailerUuid} isPool={isPool} />
    </section>
  );
}
