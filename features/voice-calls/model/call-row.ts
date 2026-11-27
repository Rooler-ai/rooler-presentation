import { formatCallDuration, getCallOrigin } from "@/entities/voice-assistant";

import type { CallOrigin, VoiceCallOwnerRead } from "@/entities/voice-assistant";
import type { CompanySummary } from "@/shared/api/generated/models";

import type { VoiceCallRead } from "./types";

export interface CallRow {
  id: string;
  provider: string;
  direction: string;
  status: string;
  fromNumber: string;
  toNumber: string;
  /** Who the call was placed for — resolved server-side (BAC-370); null = inbound / none. */
  owner: VoiceCallOwnerRead | null;
  /**
   * The company the call belongs to; null = an organization-level target
   * (candidate, pool driver, contact) — the Company column reads "Organization".
   */
  company: CompanySummary | null;
  /** For fleet-issue calls the callee is a repair shop; its name rides in `metadata`. */
  shopName: string | null;
  /** Manual / batch / scheduled — see `getCallOrigin`. */
  origin: CallOrigin;
  startedAt: string;
  duration: string;
  cost: string;
  endedReason: string;
  summary: string;
  recordingAvailable: boolean;
}

const fmtDate = (iso?: string | null) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return isNaN(d.getTime())
    ? "—"
    : d.toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
};

const fmtCost = (c?: number | null) => (c == null ? "—" : `$${c.toFixed(2)}`);

export function mapApiCallToRow(c: VoiceCallRead): CallRow {
  return {
    id: c.uuid,
    provider: c.provider,
    direction: c.direction ?? "—",
    status: c.status,
    fromNumber: c.from_number ?? "—",
    toNumber: c.to_number ?? "—",
    owner:
      c.owner ??
      (c.owner_type ? { type: c.owner_type, uuid: c.owner_uuid ?? null, name: null } : null),
    company: c.company ?? null,
    shopName: typeof c.metadata?.shop_name === "string" ? c.metadata.shop_name : null,
    origin: getCallOrigin(c).origin,
    startedAt: fmtDate(c.started_at),
    duration: formatCallDuration(c.duration_seconds),
    cost: fmtCost(c.cost),
    endedReason: c.ended_reason ?? "",
    summary: c.summary ?? "",
    recordingAvailable: Boolean(c.recording_available),
  };
}
