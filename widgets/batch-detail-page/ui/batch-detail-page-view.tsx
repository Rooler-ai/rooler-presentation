"use client";

import { CallsBoard } from "@/features/voice-calls";
import {
  BatchDetailRail,
  getBatchStatusInfo,
  useBatchDetailQuery,
  type BatchStatus,
} from "@/features/voice-batches";
import { DetailPageHeader, OutlineStatusBadge } from "@/shared/ui";
import { DetailPanelBody } from "@/shared/ui/detail-shell";

export interface BatchDetailPageViewProps {
  batchUuid: string;
  backHref: string;
}

/**
 * A call batch's page (Figma 3388:76248): the 54px header, the batch's call
 * log as the account Calls board pinned to `/voice/batches/{uuid}/call-logs`
 * on the left, and the Progress / rollup rail (412px) on the right. Composed
 * here because the log belongs to `voice-calls` and the rollup to
 * `voice-batches` — a feature may not import the other.
 */
export function BatchDetailPageView({ batchUuid, backHref }: BatchDetailPageViewProps) {
  const query = useBatchDetailQuery(batchUuid);
  const batch = query.data?.batch;
  const status = batch ? getBatchStatusInfo(batch.status as BatchStatus) : null;

  return (
    // Edge to edge inside the tenant shell, like the other detail pages.
    <div className="-mx-4 -my-4 flex min-h-full flex-col bg-surface-secondary md:-mx-6 lg:-mx-8 lg:-my-6">
      <DetailPageHeader
        title={batch?.name ?? "Batch"}
        backHref={backHref}
        statusSlot={
          status ? (
            <OutlineStatusBadge label={status.label} className={status.textClass} wide />
          ) : null
        }
      />
      <div className="flex flex-1 flex-col gap-1 pt-1 xl:flex-row">
        <main className="flex min-w-0 flex-1 flex-col gap-2 bg-surface p-4">
          {/* Figma 3388:77388: the 18px card title sits directly over the table. */}
          <h2 className="text-lg/6 font-semibold text-label">Calls</h2>
          <CallsBoard batchUuid={batchUuid} />
        </main>
        <aside className="flex w-full shrink-0 flex-col gap-1 xl:w-[412px]">
          <DetailPanelBody
            isLoading={query.isLoading}
            isError={query.isError}
            detail={query.data}
            notFoundMessage="Batch not found"
            skeletonRows={3}
            render={(detail) => <BatchDetailRail batch={detail.batch} rollup={detail.rollup} />}
          />
        </aside>
      </div>
    </div>
  );
}
