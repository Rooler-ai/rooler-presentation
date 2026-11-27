import {
  voiceAiCreateBatch,
  voiceAiGetBatch,
  voiceAiListBatches,
} from "@/shared/api/generated/voice-ai/voice-ai";

import type { BatchCallRequest, CallBatchRead } from "../model/types";

/**
 * Live counts + derived aggregates the backend rebuilds every time we hit the
 * detail endpoint. Shape is intentionally open — new fields land here as the
 * platform matures (success rate, per-status buckets, spent so far, …).
 */
export interface CallBatchRollup {
  [key: string]: unknown;
}

export interface CallBatchDetail {
  batch: CallBatchRead;
  rollup: CallBatchRollup;
}

export const voiceBatchesApi = {
  list: () => voiceAiListBatches(),
  // Backend `/voice/batches/{uuid}` returns `{ batch, rollup }` and has no
  // typed response_model — orval surfaces it as `unknown`. Assert the wrapper
  // shape here so callers get typed access.
  get: (uuid: string): Promise<CallBatchDetail> =>
    voiceAiGetBatch(uuid) as unknown as Promise<CallBatchDetail>,
  create: (data: BatchCallRequest) => voiceAiCreateBatch(data),
};
