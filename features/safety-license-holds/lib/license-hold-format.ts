import type {
  ConvictionNoticeRead,
  DisqualificationRead,
  DisqualificationReadStage,
  DisqualificationReadTable,
} from "@/shared/api/generated/models";

/**
 * Labels and colours for the License holds page. Nothing here decides a
 * status, a stage, a due date or a hold — those come from the responses
 * (`stage`, `late`, `needs_proof`, `holds_dispatch`, `due_on`); this only
 * names them.
 */

type FormatDate = (value: string | null | undefined) => string;

// ── actions ─────────────────────────────────────────────────────────────────

/** The action keys a notice row can carry (`ConvictionNoticeRead.actions[].action`). */
export type NoticeActionKey = "record_paper" | "reinstated";

/** The action keys a disqualification row can carry. */
export type DisqualificationActionKey = "confirm" | "clear" | "release_hold" | "reinstated";

type ActionItem = { [key: string]: string };

/** The backend's action entry for this key, or null — a button shows only when it's there. */
export const findAction = (
  actions: readonly ActionItem[] | undefined,
  key: string,
): ActionItem | null => (actions ?? []).find((item) => item.action === key) ?? null;

const FALLBACK_ACTION_LABEL: Record<NoticeActionKey | DisqualificationActionKey, string> = {
  record_paper: "Record a paper notice",
  reinstated: "Record the license valid again",
  confirm: "Record the state's decision",
  clear: "Clear it",
  release_hold: "Release the hold",
};

/**
 * The buttons a record shows, in the backend's order: one per known key in
 * `actions[]`, labelled with the backend's `label` (our wording only when it
 * sends none). Unknown keys are skipped — this screen has no form for them.
 */
export const recordButtons = <K extends NoticeActionKey | DisqualificationActionKey>(
  actions: readonly ActionItem[] | undefined,
  known: readonly K[],
): { key: K; label: string }[] =>
  (actions ?? []).flatMap((item) => {
    const key = item.action as K;
    if (!known.includes(key)) return [];
    return [{ key, label: item.label || FALLBACK_ACTION_LABEL[key] }];
  });

export const NOTICE_ACTION_KEYS: readonly NoticeActionKey[] = ["record_paper", "reinstated"];
export const DISQUALIFICATION_ACTION_KEYS: readonly DisqualificationActionKey[] = [
  "confirm",
  "clear",
  "release_hold",
  "reinstated",
];

// ── disqualifications ───────────────────────────────────────────────────────

/**
 * The stage line the handoff suggests (§3), with the record's own dates. A
 * lifetime disqualification in effect has no `to_on`: "Disqualified for life".
 */
export const disqualificationStageLabel = (
  disqualification: Pick<DisqualificationRead, "stage" | "from_on" | "to_on" | "reinstated_on">,
  formatDate: FormatDate,
): string => {
  switch (disqualification.stage) {
    case "likely":
      return "Likely disqualified (Rooler's count)";
    case "upcoming":
      return `Starts ${formatDate(disqualification.from_on)}`;
    case "in_effect":
      return disqualification.to_on
        ? `Disqualified until ${formatDate(disqualification.to_on)}`
        : "Disqualified for life";
    case "needs_proof":
      return "Needs proof of reinstatement";
    case "reinstated":
      return `Reinstated ${formatDate(disqualification.reinstated_on)}`;
    case "cleared":
      return "Cleared";
    default:
      return String(disqualification.stage);
  }
};

const STAGE_COLOR: Record<DisqualificationReadStage, string> = {
  likely: "var(--accent-orange)",
  upcoming: "var(--accent-blue)",
  in_effect: "var(--accent-red)",
  needs_proof: "var(--accent-red)",
  reinstated: "var(--accent-green)",
  cleared: "var(--label-tertiary)",
};

export const disqualificationStageColor = (stage: string): string =>
  STAGE_COLOR[stage as DisqualificationReadStage] ?? "var(--label-tertiary)";

/** Which 383.51 table the disqualification comes from (`table`). */
export const DISQUALIFICATION_TABLE_LABEL: Record<DisqualificationReadTable, string> = {
  major: "Major offense (Table 1)",
  serious: "Serious violations (Table 2)",
  rail_crossing: "Railroad crossing (Table 3)",
  oos: "Out-of-service order (Table 4)",
  state: "From the state's notice",
};

export const disqualificationTableLabel = (table: string | null | undefined): string =>
  table ? (DISQUALIFICATION_TABLE_LABEL[table as DisqualificationReadTable] ?? table) : "—";

const upperFirst = (text: string) => text.replace(/^\w/, (first) => first.toUpperCase());

/**
 * The period as the backend words it (`period_label`: "60 days", "180 days to
 * 1 year", "for life (the state may reinstate after 10 years)"), capitalised.
 * Only when it sends none: "For life" for a null `days`, else "N days".
 */
export const disqualificationPeriodLabel = (
  disqualification: Pick<DisqualificationRead, "period_label" | "days" | "lifetime">,
): string => {
  const label = disqualification.period_label?.trim();
  if (label) return upperFirst(label);
  if (disqualification.lifetime || disqualification.days === null) return "For life";
  if (disqualification.days === undefined) return "—";
  return `${disqualification.days} days`;
};

/**
 * "60 days · 2 serious convictions" / "For life · 1 conviction" / "At least
 * 1 year" (no count for a row recorded from the state's notice).
 */
export const disqualificationLengthLine = (
  disqualification: Pick<
    DisqualificationRead,
    "period_label" | "days" | "lifetime" | "serious_count" | "table"
  >,
): string => {
  const period = disqualificationPeriodLabel(disqualification);
  const count = disqualification.serious_count;
  if (!count) return period;
  const noun = count === 1 ? "conviction" : "convictions";
  return `${period} · ${count} ${disqualification.table === "serious" ? `serious ${noun}` : noun}`;
};

/** "60 to 120 days — the state decides" when the table gives a range (`max_days`). */
export const disqualificationRangeLine = (
  disqualification: Pick<DisqualificationRead, "days" | "max_days">,
): string | null => {
  if (!disqualification.max_days) return null;
  const low = disqualification.days ?? null;
  return low === null
    ? `Up to ${disqualification.max_days} days — the state decides`
    : `${low} to ${disqualification.max_days} days — the state decides`;
};

/** The backend's sentence, for a response that sends none (`federal_minimum_note`). */
const FEDERAL_MINIMUM_FALLBACK = "Federal minimum; the state may act on more.";

/**
 * The note shown next to every likely row (handoff 14 §0): Rooler's count is
 * the federal minimum, the state may do more. Null on other stages.
 */
export const federalMinimumNote = (
  disqualification: Pick<DisqualificationRead, "stage" | "federal_minimum_note">,
): string | null =>
  disqualification.stage === "likely"
    ? disqualification.federal_minimum_note?.trim() || FEDERAL_MINIMUM_FALLBACK
    : null;

/** For life with no reinstatement: the row can never be released (the backend sends no action). */
export const NO_REINSTATEMENT_NOTE =
  "For life with no reinstatement (49 CFR 383.51(a)(6)). This disqualification can't be released.";

/**
 * The counted tickets, linked by their number (`citations[].name`); a ticket
 * with no number, or a response with only `citation_uuids`, reads "Ticket 1",
 * "Ticket 2"…
 */
export const countedTickets = (
  disqualification: Pick<DisqualificationRead, "citations" | "citation_uuids">,
): { uuid: string; label: string }[] => {
  const refs: { uuid: string; name?: string | null }[] =
    disqualification.citations && disqualification.citations.length > 0
      ? disqualification.citations
      : (disqualification.citation_uuids ?? []).map((uuid) => ({ uuid }));
  return refs.map((ref, index) => {
    const number = ref.name?.trim();
    return { uuid: ref.uuid, label: number ? `Ticket ${number}` : `Ticket ${index + 1}` };
  });
};

/** "Sep 1, 2026 – Oct 30, 2026", or null before the state's dates are in. */
export const periodLine = (
  fromOn: string | null | undefined,
  toOn: string | null | undefined,
  formatDate: FormatDate,
): string | null => {
  if (!fromOn && !toOn) return null;
  if (fromOn && !toOn) return `From ${formatDate(fromOn)}`;
  if (!fromOn && toOn) return `Until ${formatDate(toOn)}`;
  return `${formatDate(fromOn)} – ${formatDate(toOn)}`;
};

/** Shown when a back-to-back period moved the state's dates (383.51(a)(5)). */
export const MOVED_PERIOD_NOTE = "Moved to start after the earlier disqualification";

export const wasMoved = (disqualification: Pick<DisqualificationRead, "original_from_on">) =>
  Boolean(disqualification.original_from_on);

export const CONFIRMED_BY_LABEL: Record<string, string> = {
  mvr: "MVR",
  state_notice: "State's notice",
};

// ── notices ─────────────────────────────────────────────────────────────────

export const NOTICE_KIND_LABEL: Record<string, string> = {
  conviction: "Conviction notice",
  license_action: "License action",
};

export const LICENSE_ACTION_LABEL: Record<string, string> = {
  suspended: "Suspended",
  revoked: "Revoked",
  cancelled: "Cancelled",
  disqualified: "Disqualified",
};

export const PROOF_LABEL: Record<string, string> = {
  state_letter: "State's reinstatement letter",
  state_status: "State's license-status printout",
  mvr: "Clean MVR",
};

/** The four boxes a clean MVR needs (`Reinstated.mvr_checks`). */
export const MVR_CHECK_LABEL: Record<string, string> = {
  license_valid: "Shows the license valid",
  class_and_endorsements: "Class and endorsements intact",
  medical_current: "Medical certification current",
  no_withdrawals: "No active withdrawals",
};

/** Where a license action's "told on" date came from (`received_on_source`). */
export const RECEIVED_ON_SOURCE_LABEL: Record<string, string> = {
  driver: "The day the driver got it",
  state_notice: "The date on the state's notice",
};

/** "License action · Suspended (TX)" / "Conviction notice". */
export const noticeTitle = (
  notice: Pick<ConvictionNoticeRead, "kind" | "license_action" | "license_action_state">,
): string => {
  const kind = NOTICE_KIND_LABEL[notice.kind] ?? notice.kind;
  if (notice.kind !== "license_action" || !notice.license_action) return kind;
  const action = LICENSE_ACTION_LABEL[notice.license_action] ?? notice.license_action;
  return notice.license_action_state
    ? `${kind} · ${action} (${notice.license_action_state})`
    : `${kind} · ${action}`;
};

export type NoticeState = { label: string; color: string };

/**
 * The one state a notice row leads with, from the response's flags in order
 * of urgency: a hold needing proof, a hold, reinstated, then the signature
 * (late or not).
 */
export const noticeState = (
  notice: Pick<
    ConvictionNoticeRead,
    "needs_proof" | "holds_dispatch" | "reinstated_on" | "signed_at" | "late" | "kind"
  >,
  formatDate: FormatDate,
): NoticeState => {
  if (notice.needs_proof) {
    return { label: "Needs proof of reinstatement", color: "var(--accent-red)" };
  }
  if (notice.holds_dispatch) return { label: "Holding dispatch", color: "var(--accent-red)" };
  if (notice.reinstated_on) {
    return {
      label: `Reinstated ${formatDate(notice.reinstated_on)}`,
      color: "var(--accent-green)",
    };
  }
  if (notice.signed_at) {
    return notice.late
      ? { label: "Signed late", color: "var(--accent-orange)" }
      : { label: "Signed", color: "var(--accent-green)" };
  }
  return notice.late
    ? { label: "Unsigned · late", color: "var(--accent-red)" }
    : { label: "Waiting for signature", color: "var(--accent-blue)" };
};

/** Shown when the driver was on a load as the hold started. */
export const DISPATCH_ALERTED_NOTE = "Dispatch was told to arrange a relay";

/** Where a ticket opens (`/safety/tickets/<uuid>`), through `ScopedLink`. */
export const ticketHref = (citationUuid: string): string => `/safety/tickets/${citationUuid}`;

/** Our wording for the notice keys that read badly as words; the rest are spelled from the key. */
const CONTENT_LABEL: Record<string, string> = {
  serious_label: "Serious violation",
  oos_order_violated: "Violated an out-of-service order",
  in_cmv: "In a commercial vehicle",
};

/** Bookkeeping, not part of what the notice says: the deadline's time zone and the told-on source (shown on its own). */
const HIDDEN_CONTENT_KEYS = new Set(["due_zone", "received_on_source"]);

/**
 * The notice text (`contents`) as label/value rows, in the backend's order:
 * keys become words ("conviction_on" → "Conviction on", a few in our wording),
 * scalars print, a nested value prints as JSON. Empty values and bookkeeping
 * keys are skipped, and `serious` when `serious_label` words it; any new key
 * the backend adds still shows.
 */
export const contentRows = (
  contents: Record<string, unknown> | undefined,
): { label: string; value: string }[] =>
  Object.entries(contents ?? {}).flatMap(([key, value]) => {
    if (value === null || value === undefined || value === "") return [];
    if (HIDDEN_CONTENT_KEYS.has(key)) return [];
    if (key === "serious" && contents && "serious_label" in contents) return [];
    const label =
      CONTENT_LABEL[key] ?? key.replace(/_/g, " ").replace(/^\w/, (first) => first.toUpperCase());
    const text =
      typeof value === "boolean"
        ? value
          ? "Yes"
          : "No"
        : typeof value === "object"
          ? JSON.stringify(value)
          : String(value);
    return [{ label, value: text }];
  });
