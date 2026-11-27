/**
 * Unit notices to the insurer — the pure rules the Notices tab shows
 * (`docs/guides/fleet/05-insurance-notices-and-reports.md`): which statuses
 * are open, which actions a status allows, the due wording, the ACORD 129 row
 * laid out in the backend's column order.
 */
import type {
  AcordField,
  AppFleetInsuranceSchemasNoticesNoticeRead as NoticeRead,
  AppFleetInsuranceSchemasNoticesUnitRef as UnitRef,
} from "@/shared/api/generated/models";

import { NOTICE_STATUS_LABEL, type InsuranceTone, type NoticeStatus } from "../model/types";

/** Draft, sent and waiting — what still needs someone (the tab's default). */
export const OPEN_NOTICE_STATUSES: readonly NoticeStatus[] = [
  "draft",
  "sent",
  "waiting_for_insurer",
];

export type NoticeScope = "open" | "all";

export const NOTICE_SCOPE_OPTIONS: readonly { value: NoticeScope; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "all", label: "All" },
];

/** The querykit clause the scope tabs pin — `undefined` for All. */
export function noticeScopeFilter(scope: NoticeScope): string | undefined {
  return scope === "open"
    ? JSON.stringify({ status: { $in: [...OPEN_NOTICE_STATUSES] } })
    : undefined;
}

export const noticeStatusLabel = (status: string): string =>
  NOTICE_STATUS_LABEL[status as NoticeStatus] ?? status;

export function noticeStatusTone(status: string): InsuranceTone {
  switch (status) {
    case "draft":
      return "warn";
    case "sent":
    case "waiting_for_insurer":
      return "info";
    case "confirmed":
      return "ok";
    default:
      return "muted";
  }
}

export const NOTICE_ACTION_LABEL: Record<string, string> = {
  add: "Add to policy",
  remove: "Remove from policy",
};

export const noticeActionLabel = (action: string): string => NOTICE_ACTION_LABEL[action] ?? action;

/** The usual newly-acquired window; the coverage's own one rides in the server message. */
const DEFAULT_REPLACEMENT_DAYS = 30;

/**
 * The case and what it means for cover — the reader's question is "is it
 * covered right now?". A replacement's window is the coverage's
 * `newly_acquired_days`, which the server message carries ("Covered for 45
 * days if you tell the insurer."); 30 when the message doesn't say.
 */
export function noticeCaseText(
  noticeCase: string | null | undefined,
  message?: string | null,
): string | null {
  if (!noticeCase) return null;
  if (noticeCase === "additional") return "Additional — not covered until added";
  if (noticeCase === "replacement") {
    const days = Number(/covered for (\d+) days?/i.exec(message ?? "")?.[1]);
    const window = Number.isFinite(days) && days > 0 ? days : DEFAULT_REPLACEMENT_DAYS;
    return `Replacement — covered ${window} ${window === 1 ? "day" : "days"} if you tell the insurer`;
  }
  return noticeCase;
}

export const TOLD_HOW_OPTIONS = [
  { value: "email", label: "By email" },
  { value: "phone", label: "By phone" },
  { value: "portal", label: "On the insurer's portal" },
] as const;

export const toldHowLabel = (how: string | null | undefined): string =>
  TOLD_HOW_OPTIONS.find((option) => option.value === how)?.label ?? how ?? "—";

export const AGENT_DECISION_LABEL: Record<string, string> = {
  added: "Added to the policy",
  removed: "Removed from the policy",
  declined: "Declined",
};

export const CONFIRMED_BY_LABEL: Record<string, string> = {
  schedule: "An uploaded vehicle schedule or endorsement",
  agent_link: "The agent's approve link",
};

export interface NoticeDue {
  text: string;
  overdue: boolean;
}

/**
 * "N days left" / "Due today" / "Overdue by N days" — from the server's
 * `days_left`, which is set on open notices only (negative when overdue).
 * Closed notices have no countdown.
 */
export function noticeDue(daysLeft: number | null | undefined): NoticeDue | null {
  if (daysLeft === null || daysLeft === undefined || !Number.isFinite(daysLeft)) return null;
  if (daysLeft === 0) return { text: "Due today", overdue: false };
  if (daysLeft > 0) {
    return { text: `${daysLeft} ${daysLeft === 1 ? "day" : "days"} left`, overdue: false };
  }
  const late = Math.abs(daysLeft);
  return { text: `Overdue by ${late} ${late === 1 ? "day" : "days"}`, overdue: true };
}

/** Whether the daily safety-net sweep found this notice (`found_by: "sweep"`). */
export const isFoundByDailyCheck = (notice: Pick<NoticeRead, "found_by">): boolean =>
  notice.found_by === "sweep";

/**
 * column.id → backend sort field. Only the fields the notices list sorts by
 * (backend answer 7: `due_on`, `acquired_on`, `sent_at`, `confirmed_on`,
 * `created_at`, `status`) that have a column — and of those only what
 * `query-config.sortable` lists becomes sortable.
 */
export const NOTICE_SORT_FIELDS: Record<string, string> = {
  due: "due_on",
  status: "status",
};

/** The Open view's default order: soonest due first. */
export const DEFAULT_OPEN_NOTICES_SORT = "due_on:asc";

/**
 * The `sort` the notices list sends: the picked column, else soonest due first
 * on the Open view (once query-config lists `due_on` — an unknown field would
 * be refused), else the server's own order.
 */
export function noticesSortParam(
  picked: string | undefined,
  scope: NoticeScope,
  sortable: readonly string[] | undefined,
): string | undefined {
  if (picked) return picked;
  return scope === "open" && sortable?.includes("due_on") ? DEFAULT_OPEN_NOTICES_SORT : undefined;
}

/** Only a draft can be emailed (409 otherwise). */
export const canSendNotice = (status: string): boolean => status === "draft";
/** "I told the insurer" — refused once confirmed or cancelled. Already waiting = nothing to record. */
export const canTellInsurer = (status: string): boolean => status === "draft" || status === "sent";
/** Cancel any time before the insurer confirmed. */
export const canCancelNotice = (status: string): boolean =>
  status !== "confirmed" && status !== "cancelled";

export const unitKindLabel = (kind: string): string => (kind === "trailer" ? "Trailer" : "Truck");

export function unitDisplay(unit: Pick<UnitRef, "kind" | "number" | "vin">): string {
  const name = unit.number ? `#${unit.number}` : unit.vin ? unit.vin : "Unknown unit";
  return `${unitKindLabel(unit.kind)} ${name}`;
}

export function formatAcordValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number" || typeof value === "string") return String(value);
  return JSON.stringify(value);
}

export interface AcordEntry {
  key: string;
  label: string;
  value: string;
}

/**
 * The drafted ACORD row as label → value, in the backend's column order. A key
 * the row carries but the field list doesn't (or every key, before the list
 * loads) follows at the end under its own name, so nothing is hidden.
 */
export function acordRowEntries(
  row: NoticeRead["acord_row"] | null | undefined,
  fields: readonly AcordField[] | null | undefined,
): AcordEntry[] {
  if (!row) return [];
  const known = new Set<string>();
  const entries: AcordEntry[] = [];
  for (const field of fields ?? []) {
    known.add(field.key);
    if (!(field.key in row)) continue;
    entries.push({ key: field.key, label: field.label, value: formatAcordValue(row[field.key]) });
  }
  for (const key of Object.keys(row)) {
    if (known.has(key)) continue;
    entries.push({ key, label: key.replace(/_/g, " "), value: formatAcordValue(row[key]) });
  }
  return entries;
}

/** Recipients typed as one line — commas, semicolons, spaces or new lines between them. */
export function parseRecipients(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(/[\s,;]+/)
        .map((part) => part.trim())
        .filter(Boolean),
    ),
  );
}

/** 422 on send: the coverage has no notice contact nor claims email, and no recipient was typed. */
export const NOTICE_NO_CONTACT_MESSAGE =
  "This coverage has no notice contact or claims email. Set the notice contact on the policy, or add a recipient here.";
