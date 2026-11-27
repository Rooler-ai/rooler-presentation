import type { SafetyTone } from "@/entities/safety/model/tone";
import type { CrashPageRead, CrashPagingSetup } from "@/shared/api/generated/models";

import { formatCrashTime, pageLevelLabel, type CrashZone } from "./crash-format";

/*
 * Who was paged (FRONTEND-322 #8, #21; backend handoff 42): each page with its
 * role and level — the designated employer representative stands out — the
 * delivery and why a text or push didn't go, times in the crash's zone, and the
 * notice when nobody holds the DER role.
 */

/** The app's roles screen (`paging_setup.roles_link` is a placeholder, handoff 42). */
export const ROLES_HREF = "/company-settings/users?tab=roles";

const DELIVERY: Record<string, string> = {
  sent: "delivered",
  failed: "failed",
  skipped: "skipped",
};

export interface PagingRowView {
  name: string;
  /** Level 1 — the designated employer representative. */
  der: boolean;
  /** "Level 1 · Designated employer representative". */
  role: string;
  state: { label: string; tone: SafetyTone };
  /** When it was acknowledged, escalated or closed, in the crash's zone. */
  time: string | null;
  /** "Paged 4:32 AM CST · push delivered · SMS skipped". */
  line: string;
  /** Why the text or push didn't go: "SMS: No phone number on file". */
  reasons: string[];
}

export const pagingRowView = (
  page: CrashPageRead,
  zone: CrashZone | null | undefined,
  now: Date = new Date(),
): PagingRowView => {
  const state: { label: string; tone: SafetyTone } = page.acknowledged_at
    ? { label: "Acknowledged", tone: "success" }
    : page.closed_at
      ? { label: "Closed", tone: "muted" }
      : page.escalated_at
        ? { label: "Escalated", tone: "warning" }
        : { label: "Waiting", tone: "danger" };
  const at = (value: string | null | undefined) =>
    formatCrashTime(value, zone, { now, viewer: false });
  const push = page.push_status ? (DELIVERY[page.push_status] ?? page.push_status) : null;
  const sms = page.sms_status ? (DELIVERY[page.sms_status] ?? page.sms_status) : null;
  const delivery =
    push && sms
      ? push === sms
        ? `push and SMS ${push}`
        : `push ${push} · SMS ${sms}`
      : push
        ? `push ${push}`
        : sms
          ? `SMS ${sms}`
          : null;
  const sent = formatCrashTime(page.sent_at, zone, { now });
  return {
    name: page.user?.name?.trim() || "Unknown user",
    der: page.level === 1,
    role: `Level ${page.level} · ${pageLevelLabel(page.level, page.role)}`,
    state,
    time: at(page.acknowledged_at ?? page.closed_at ?? page.escalated_at),
    line: [sent ? `Paged ${sent}` : null, delivery].filter(Boolean).join(" · "),
    reasons: [
      page.sms_reason?.trim() ? `SMS: ${page.sms_reason.trim()}` : null,
      page.push_reason?.trim() ? `Push: ${page.push_reason.trim()}` : null,
    ].filter((reason): reason is string => reason !== null),
  };
};

/**
 * The notice above the pages when nobody holds the DER role (#21): "No
 * designated employer representative is set, so safety personnel were paged".
 * Null when a DER is set or the server sent no setup.
 */
export const pagingSetupNotice = (
  setup: CrashPagingSetup | null | undefined,
  paged: boolean,
): string | null => {
  if (!setup || setup.der_set) return null;
  if (setup.first_role === "safety_personnel")
    return `No designated employer representative is set, so safety personnel ${paged ? "were paged" : "are paged first"}`;
  if (setup.first_role === "owner")
    return `No designated employer representative or safety personnel is set, so the owner ${
      paged ? "was paged" : "is paged first"
    }`;
  if (!setup.first_role)
    return "No designated employer representative, safety personnel or owner is set, so nobody can be paged";
  return setup.line?.trim() || "No designated employer representative is set";
};
