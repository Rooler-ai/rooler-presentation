"use client";

import type { BinderScanRead } from "@/shared/api/generated/models";
import { getApiErrorMessage } from "@/shared/lib";
import { formatDateTime } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconClockRewind, IconMarkerPin01 } from "@/shared/ui/icons";

import { useBinderScansQuery } from "../../../hooks";
import { binderScanInspectionLabel, binderScanLine, binderScanPlace } from "../../../lib/binder-qr";
import { OverviewCard } from "../overview/overview-card";
import { useScopeKey } from "@/shared/tenancy";
import { ScopedLink } from "@/shared/ui";

function ScanRow({
  scan,
  scopeKey,
  canReadInspections,
}: {
  scan: BinderScanRead;
  scopeKey: string | null;
  canReadInspections: boolean;
}) {
  const place = binderScanPlace(scan);
  const inspection = scan.inspection;
  return (
    <li className="flex flex-col gap-0.5 p-3">
      <p className="text-sm/4.5 font-semibold text-label">{formatDateTime(scan.scanned_at)}</p>
      <p className="text-sm/5 font-medium text-label-secondary">{binderScanLine(scan)}</p>
      {place ? (
        <p className="flex items-center gap-1 text-sm/5 font-medium text-label-tertiary">
          <IconMarkerPin01 className="size-4 shrink-0" aria-hidden="true" />
          <span className="truncate">Near {place}</span>
        </p>
      ) : null}
      {inspection ? (
        scopeKey && canReadInspections ? (
          <ScopedLink
            href={`/safety/inspection/${inspection.uuid}`}
            className="w-fit text-sm/5 font-medium text-accent-blue underline-offset-2 hover:underline"
          >
            {binderScanInspectionLabel(inspection)}
          </ScopedLink>
        ) : (
          <p className="text-sm/5 font-medium text-label-tertiary">
            {binderScanInspectionLabel(inspection)}
          </p>
        )
      ) : null}
    </li>
  );
}

/**
 * The truck's scan log (§38): every time the sticker was scanned, newest
 * first (kept 90 days) — when, what the officer opened (the server's line),
 * roughly where, and the roadside inspection it led to, if one was recorded
 * that day (a link with `inspection:read`, plain text without). No realtime:
 * the query refetches when the tab opens and on window focus.
 */
export function BinderScansBlock({ truckUuid }: { truckUuid: string }) {
  const scopeKey = useScopeKey();
  const canReadInspections = useCan(PERMISSIONS.INSPECTION_READ);
  const { data, isLoading, isError, error, refetch, isRefetching } = useBinderScansQuery(truckUuid);
  const items = data?.items ?? [];

  return (
    <OverviewCard icon={IconClockRewind} title="Scans" subtitle="Last 90 days">
      {isLoading ? (
        <div className="flex flex-col gap-2" aria-busy="true">
          <Skeleton className="h-16 w-full rounded-2xl" />
          <Skeleton className="h-16 w-full rounded-2xl" />
        </div>
      ) : isError ? (
        <div className="flex items-center gap-3">
          <p className="min-w-0 flex-1 text-sm/5 font-medium text-label-tertiary">
            {getApiErrorMessage(error, "Couldn't load the scans.")}
          </p>
          <Button
            variant="outline"
            className="h-8 shrink-0 px-3"
            disabled={isRefetching}
            onClick={() => void refetch()}
          >
            Try again
          </Button>
        </div>
      ) : items.length === 0 ? (
        <p className="text-sm/5 font-medium text-label-tertiary">No scans yet.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line overflow-hidden rounded-2xl border border-line">
          {items.map((scan) => (
            <ScanRow
              key={scan.uuid}
              scan={scan}
              scopeKey={scopeKey ?? null}
              canReadInspections={canReadInspections}
            />
          ))}
        </ul>
      )}
      {!isLoading && !isError && data?.note ? (
        <p className="text-xs/4 font-medium text-label-tertiary">{data.note}</p>
      ) : null}
    </OverviewCard>
  );
}
