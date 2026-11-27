import { formatDateTime } from "@/shared/lib/format";

import type { VoiceCallRead } from "../model/types";

/** "—", "45s", "3m 12s". */
export function formatCallDuration(seconds: number | null | undefined): string {
  if (seconds == null) return "—";
  const min = Math.floor(seconds / 60);
  const sec = Math.floor(seconds % 60);
  return min > 0 ? `${min}m ${sec}s` : `${sec}s`;
}

/** When the call started — falls back to when it was created (queued calls). */
export function formatCallStartedAt(
  call: Pick<VoiceCallRead, "started_at" | "created_at">,
): string {
  return formatDateTime(call.started_at ?? call.created_at);
}
