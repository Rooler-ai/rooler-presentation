import type {
  AppSafetyClaimsSchemasDetailsActivityRead as ActivityRead,
  ClaimPaymentRead,
} from "@/shared/api/generated/models";
import type { ActivityFeedTag, ActivityFeedTone } from "@/shared/ui/activity-feed";

import { PAID_BY_OUR_INSURER, type ActivityGroup } from "./claim-labels";
import { formatLongDate, todayIso } from "./dates";

/** What each activity type is called on its card's tertiary line. */
const TYPE_LABELS: Record<string, string> = {
  call: "Call",
  email: "Email",
  note: "Note",
  document: "Document",
  follow_up: "Follow-up",
  stage: "Stage change",
  payment: "Payment",
  /** The incident file's fault decision (handoff 11 §1) — shown under "All" only. */
  decision: "Decision",
};

/**
 * The tertiary line under an entry's title (Figma 5839:88905 "Outgoing call ·
 * … · by the assistant"): the type, then who logged it — Rooler when nobody
 * did. Rooler's own lines (`system`) say just that.
 */
export const activityMetaLine = (
  item: Pick<ActivityRead, "type" | "who"> & Partial<Pick<ActivityRead, "title" | "restricted">>,
): string => {
  const type = TYPE_LABELS[item.type];
  // The placeholder carries no author: "by Rooler" would put a name on it.
  if (isRestrictedPlaceholder(item)) return type ?? "";
  const who = item.who?.full_name ?? "Rooler";
  return type ? `${type} · by ${who}` : `By ${who}`;
};

/** The title the backend puts on a medical entry for a viewer without medical access. */
export const RESTRICTED_ACTIVITY_TITLE = "Medical entry, owner and HR only";

/** The chip on a medical entry or file (Part 3 S17.9): the backend enforces who sees it. */
export const RESTRICTED_LABEL = "Owner and HR only";

/**
 * A medical entry as a viewer without access gets it: the backend's
 * placeholder title, nothing else. It says who may read it already, so it
 * takes no chip.
 */
export const isRestrictedPlaceholder = (
  item: Partial<Pick<ActivityRead, "title" | "restricted">>,
): boolean => Boolean(item.restricted) && item.title === RESTRICTED_ACTIVITY_TITLE;

/** An open follow-up whose date has passed. */
export const isOverdueFollowUp = (
  item: Pick<ActivityRead, "type" | "follow_up_on" | "follow_up_done_at">,
  today: string = todayIso(),
): boolean =>
  item.type === "follow_up" &&
  !item.follow_up_done_at &&
  Boolean(item.follow_up_on) &&
  item.follow_up_on! < today;

/**
 * The rail glyph's colour (the feed's tone): green for money in or out and a
 * done follow-up, orange for an overdue one, primary for everything else.
 */
export const activityFeedTone = (
  item: Pick<ActivityRead, "type" | "follow_up_on" | "follow_up_done_at">,
  today: string = todayIso(),
): ActivityFeedTone => {
  if (item.type === "payment") return "done";
  if (item.type !== "follow_up") return "neutral";
  if (item.follow_up_done_at) return "done";
  return isOverdueFollowUp(item, today) ? "attention" : "neutral";
};

/**
 * The header band's pills: "Owner and HR only" on a medical entry the viewer
 * may read, "Overdue" on a follow-up past its date.
 */
export const activityTags = (
  item: Pick<ActivityRead, "type" | "follow_up_on" | "follow_up_done_at"> &
    Partial<Pick<ActivityRead, "title" | "restricted">>,
  today: string = todayIso(),
): ActivityFeedTag[] => {
  const tags: ActivityFeedTag[] = [];
  if (item.restricted && !isRestrictedPlaceholder(item)) tags.push({ label: RESTRICTED_LABEL });
  if (isOverdueFollowUp(item, today)) tags.push({ label: "Overdue", tone: "danger" });
  return tags;
};

/** The Activity tab's filter chips, in the order they show, with the backend's group per chip. */
export const ACTIVITY_FILTERS = [
  { value: "all", label: "All" },
  { value: "calls_emails", label: "Calls and emails" },
  { value: "documents", label: "Documents" },
  { value: "payments", label: "Payments" },
  { value: "stages", label: "Stage changes" },
] as const satisfies readonly { value: ActivityGroup; label: string }[];

/** The chips with the backend's counts (a missing count reads 0). */
export const activityFilters = (
  counts: Partial<Record<ActivityGroup, number>> | undefined,
): { value: ActivityGroup; label: string; count: number }[] =>
  ACTIVITY_FILTERS.map((f) => ({ value: f.value, label: f.label, count: counts?.[f.value] ?? 0 }));

/** The feed's empty line: the whole log, or only the chosen kind. */
export const activityEmptyText = (group: ActivityGroup): string =>
  group === "all" ? "Nothing logged yet." : "Nothing logged of this kind yet.";

/**
 * A follow-up's line under its text (the frame's "Mike Torres · was due
 * Oct 16"): "Due Oct 21, 2026", "Was due Oct 16, 2026" once overdue, or
 * "Done Oct 18, 2026". Null for every other type.
 */
export const followUpLine = (
  item: Pick<ActivityRead, "type" | "follow_up_on" | "follow_up_done_at">,
  today: string = todayIso(),
): string | null => {
  if (item.type !== "follow_up") return null;
  if (item.follow_up_done_at) return `Done ${formatLongDate(item.follow_up_done_at)}`.trim();
  if (!item.follow_up_on) return null;
  const day = formatLongDate(item.follow_up_on);
  return isOverdueFollowUp(item, today) ? `Was due ${day}` : `Due ${day}`;
};

// ── Payment entries ────────────────────────────────────────────────────────

const detailString = (entry: Pick<ActivityRead, "details">, key: string): string | null => {
  const value = entry.details?.[key];
  return typeof value === "string" || typeof value === "number" ? String(value) : null;
};

/**
 * The live payment a "Payment made / received / edited" entry is about, so
 * its row can offer Edit and Remove: by `details.payment_uuid` (handoff 46).
 * Lines written before that carry only `{direction, amount}` and the body
 * "To Dana Fields · ACH · Nov 24, 2026" ("Payment edited" has no body): for
 * those, one payment of that direction and amount whose payee and date the
 * body names (no body: the amount alone).
 * Null for a removal, for anything not a payment, and when no payment — or
 * more than one different payment — fits.
 */
export const paymentForActivity = (
  entry: Pick<ActivityRead, "type" | "body" | "details">,
  payments: readonly ClaimPaymentRead[] | null | undefined,
): ClaimPaymentRead | null => {
  if (entry.type !== "payment" || !payments?.length) return null;
  if (entry.details?.removed) return null;
  const uuid = detailString(entry, "payment_uuid");
  if (uuid) return payments.find((p) => p.uuid === uuid) ?? null;
  const direction = detailString(entry, "direction");
  const amount = Number(detailString(entry, "amount"));
  if (!direction || !Number.isFinite(amount)) return null;
  const body = entry.body?.trim() ?? "";
  const fits = payments.filter((p) => {
    if (p.direction !== direction || Number(p.amount) !== amount) return false;
    if (!body) return true;
    const lead = `${p.direction === "out" ? "To" : "From"} ${p.counterparty.trim()}`;
    const day = formatLongDate(p.paid_on);
    return body.startsWith(lead) && (!day || body.endsWith(day));
  });
  return fits.length === 1 ? fits[0]! : null;
};

/**
 * A payment entry's text: the backend's body, with "paid by our insurer"
 * added when the payment it is about was our insurer's money (the body
 * doesn't say so).
 */
export const paymentActivityText = (
  entry: Pick<ActivityRead, "body">,
  payment: Pick<ClaimPaymentRead, "direction" | "paid_by_our_insurer"> | null,
): string => {
  const body = entry.body?.trim() ?? "";
  if (!payment || payment.direction !== "out" || !payment.paid_by_our_insurer) return body;
  if (body.toLowerCase().includes(PAID_BY_OUR_INSURER)) return body;
  return body ? `${body} · ${PAID_BY_OUR_INSURER}` : "Paid by our insurer";
};

/** The `?activity=` values: the filter chips' groups. */
export const ACTIVITY_GROUPS = ACTIVITY_FILTERS.map((f) => f.value);

/** The query param the Activity tab keeps its filter chip in (`?tab=activity&activity=payments`). */
export const ACTIVITY_FILTER_PARAM = "activity";
