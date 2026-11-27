import type { ArBatchStatus } from "@/shared/api/generated/models";

/** Dots beside `posting` while SSE is open; hidden once status leaves `posting` (e.g. `sent`). */
export function isArBatchPostingStreamActive(
  batchUuid: string,
  batchStatus: ArBatchStatus,
  activeStreamBatchUuids: ReadonlySet<string>,
): boolean {
  return batchStatus === "posting" && activeStreamBatchUuids.has(batchUuid);
}
