"use client";

import { isNotFoundError, sanitizeFromParam } from "@/shared/lib";
import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useParams, useSearchParams } from "next/navigation";

import { TripLinehaulRecalculateAction } from "@/features/accounting/ap";
import { ArLoadInvoiceCard } from "@/features/accounting/ar";
import { FilesSection } from "@/features/files";
import { LoadDetailsPage, loadsKeys, useLoadArQuery, useLoadDetailQuery } from "@/features/loads";
import { EntityDetailPanels } from "@/widgets/entity-detail-panels";
import { useScopeKey } from "@/shared/tenancy";
import { useScopedRouter } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { NotInSelectionFallback } from "@/shared/ui/error-boundary";

export default function LoadDetailsRoute() {
  const router = useScopedRouter();
  const params = useParams<{ loadId: string }>();
  const searchParams = useSearchParams();
  const scopeKey = useScopeKey();
  const { loadId } = params;

  const query = useLoadDetailQuery(loadId);
  /* Where the load stands with AR — what the Load info tab's Invoice card
     shows (number, status, batch, terms), plus the `invoice_uuid` it uses to
     fetch the amount. Composed at the app layer because `features/loads` may
     not import `features/accounting/ar`. */
  const { data: loadAr } = useLoadArQuery(loadId);

  /* A correction lands on the settlement's copy of the trip, so AP refreshes
     its own cache — but the Driver earnings panel reads the same figure from
     `/trips/{uuid}/financials`, which AP has no business knowing about. The
     two are joined here, at the layer that already composes them. */
  const queryClient = useQueryClient();
  const refreshTripFinancials = useCallback(
    (tripUuid: string) => {
      void queryClient.invalidateQueries({
        queryKey: loadsKeys.tripFinancials(scopeKey, tripUuid),
      });
    },
    [queryClient, scopeKey],
  );

  const from = sanitizeFromParam(searchParams.get("from"));

  const goToList = useCallback(() => {
    router.push(from ?? "/loads");
  }, [from, router]);

  if (query.isLoading) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4 bg-surface p-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-8 w-full rounded-full" />
        <Skeleton className="h-[66px] w-full rounded-xl" />
        <Skeleton className="h-[340px] w-full rounded-xl" />
      </div>
    );
  }

  if (!query.data) {
    // A 404 under a company selection: the load may belong to an unselected company.
    if (isNotFoundError(query.error)) {
      return (
        <NotInSelectionFallback
          title="Load not found in the selected companies"
          backHref={from ?? "/loads"}
        />
      );
    }
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 bg-surface p-8">
        <p className="text-sm text-label-secondary">Failed to load this load.</p>
        <Button variant="outline" size="sm" onClick={goToList}>
          Back to loads
        </Button>
      </div>
    );
  }

  return (
    <>
      <LoadDetailsPage
        load={query.data}
        filesSlot={<FilesSection ownerType="loads" ownerUuid={query.data.uuid} variant="compact" />}
        invoiceCardSlot={
          <ArLoadInvoiceCard loadAr={loadAr} broker={query.data.broker} className="flex-1" />
        }
        /* Correcting a driver's share is an accounting act on the settlement's
           copy of the trip — `features/loads` may not reach into AP for it, and
           renders nothing when the viewer cannot perform it. */
        linehaulActionsSlot={({ tripUuid, driverUuid, isIncluded }) => (
          <TripLinehaulRecalculateAction
            tripUuid={tripUuid}
            driverUuid={driverUuid}
            isIncluded={isIncluded}
            onCorrected={() => refreshTripFinancials(tripUuid)}
          />
        )}
        onBack={goToList}
      />
      {/* Legacy `?…=` link forwarder; renders nothing. */}
      <EntityDetailPanels />
    </>
  );
}
