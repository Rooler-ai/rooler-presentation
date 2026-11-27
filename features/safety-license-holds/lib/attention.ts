import { differenceInCalendarDays, parseISO } from "date-fns";

import type { ConvictionNoticeRead, DisqualificationRead } from "@/shared/api/generated/models";

import type { AttentionFocus, AttentionKind } from "../model/url-state";
import {
  LICENSE_ACTION_LABEL,
  NOTICE_KIND_LABEL,
  disqualificationLengthLine,
  disqualificationStageLabel,
  disqualificationTableLabel,
  periodLine,
} from "./license-hold-format";

/**
 * The page's one list and the summary cards over it. Nothing here decides a
 * hold or a deadline: a record is open because the backend says it holds
 * dispatch (`holds_dispatch`) or offers a step (`actions[]`) and closed
 * otherwise, and the cards count the backend's own flags (`holds_dispatch`,
 * `needs_proof`, `stage`, `signed_at`, `late`).
 */

export type AttentionRow =
  | { kind: "disqualification"; id: string; record: DisqualificationRead }
  | { kind: "notice"; id: string; record: ConvictionNoticeRead };

const hasActions = (record: { actions?: readonly unknown[] }) => (record.actions ?? []).length > 0;

const needsAction = (record: { holds_dispatch?: boolean; actions?: readonly unknown[] }) =>
  Boolean(record.holds_dispatch) || hasActions(record);

const isUnsignedConviction = (notice: ConvictionNoticeRead) =>
  notice.kind === "conviction" && !notice.signed_at;

/** Whether a row belongs under a summary card. */
export const matchesFocus = (row: AttentionRow, focus: AttentionFocus): boolean => {
  switch (focus) {
    case "holding":
      return Boolean(row.record.holds_dispatch);
    case "proof":
      return row.kind === "disqualification"
        ? row.record.stage === "needs_proof"
        : Boolean(row.record.needs_proof);
    case "likely":
      return row.kind === "disqualification" && row.record.stage === "likely";
    case "unsigned":
      return row.kind === "notice" && isUnsignedConviction(row.record);
  }
};

/**
 * Every record that holds a driver or waits on the office, the holds first
 * (each list keeps the backend's order inside its group).
 */
export const attentionRows = (
  disqualifications: readonly DisqualificationRead[] | undefined,
  notices: readonly ConvictionNoticeRead[] | undefined,
): AttentionRow[] => {
  const rows: AttentionRow[] = [
    ...(disqualifications ?? [])
      .filter(needsAction)
      .map((record): AttentionRow => ({ kind: "disqualification", id: record.uuid, record })),
    ...(notices ?? [])
      .filter(needsAction)
      .map((record): AttentionRow => ({ kind: "notice", id: record.uuid, record })),
  ];
  const holding = rows.filter((row) => row.record.holds_dispatch);
  const waiting = rows.filter((row) => !row.record.holds_dispatch);
  return [...holding, ...waiting];
};

/** Every record that neither holds a driver nor waits on the office: signed, reinstated, cleared. */
export const closedRows = (
  disqualifications: readonly DisqualificationRead[] | undefined,
  notices: readonly ConvictionNoticeRead[] | undefined,
): AttentionRow[] => [
  ...(disqualifications ?? [])
    .filter((record) => !needsAction(record))
    .map((record): AttentionRow => ({ kind: "disqualification", id: record.uuid, record })),
  ...(notices ?? [])
    .filter((record) => !needsAction(record))
    .map((record): AttentionRow => ({ kind: "notice", id: record.uuid, record })),
];

export type AttentionCounts = Record<AttentionFocus, number> & {
  /** Open rows. */
  total: number;
  /** Unsigned conviction notices already past their due date (`late`). */
  unsignedLate: number;
  /** Distinct drivers behind the holds. */
  driversHeld: number;
};

export const attentionCounts = (rows: readonly AttentionRow[]): AttentionCounts => {
  const count = (focus: AttentionFocus) => rows.filter((row) => matchesFocus(row, focus)).length;
  const held = new Set(
    rows.filter((row) => row.record.holds_dispatch).map((row) => row.record.driver?.uuid ?? row.id),
  );
  return {
    total: rows.length,
    holding: count("holding"),
    proof: count("proof"),
    likely: count("likely"),
    unsigned: count("unsigned"),
    unsignedLate: rows.filter(
      (row) => row.kind === "notice" && isUnsignedConviction(row.record) && row.record.late,
    ).length,
    driversHeld: held.size,
  };
};

/**
 * How far a due date is, in words: "Today", "Tomorrow", "In 5 days",
 * "3 days late". Lateness is the backend's call (`late`: the deadline runs in
 * the home terminal's time zone) — a past date it hasn't flagged reads as
 * today rather than late.
 */
export const dueHint = (
  dueOn: string | null | undefined,
  late: boolean | null | undefined,
  today: Date,
): { text: string; late: boolean } | null => {
  if (!dueOn) return null;
  const days = differenceInCalendarDays(parseISO(dueOn), today);
  if (Number.isNaN(days)) return null;
  if (late) {
    const over = Math.max(1, -days);
    return { text: over === 1 ? "1 day late" : `${over} days late`, late: true };
  }
  if (days <= 0) return { text: "Today", late: false };
  if (days === 1) return { text: "Tomorrow", late: false };
  return { text: `In ${days} days`, late: false };
};

/** What a row is, in words — the Type chip and its quick filter. */
export const ATTENTION_KIND_LABEL: Record<AttentionKind, string> = {
  disqualification: "CDL disqualification",
  license_action: NOTICE_KIND_LABEL.license_action ?? "License action",
  conviction: NOTICE_KIND_LABEL.conviction ?? "Conviction notice",
};

export const attentionKind = (row: AttentionRow): AttentionKind =>
  row.kind === "disqualification"
    ? "disqualification"
    : row.record.kind === "license_action"
      ? "license_action"
      : "conviction";

type FormatDate = (value: string | null | undefined) => string;

/**
 * What happened, in two lines: "License suspended by CT" over its period,
 * "Convicted Nov 9, 2026", or the disqualification's stage over its length and
 * 383.51 table. Only words the record's own fields.
 */
export const attentionWhat = (
  row: AttentionRow,
  formatDate: FormatDate,
): { main: string; sub: string | null } => {
  if (row.kind === "disqualification") {
    const period = periodLine(row.record.from_on, row.record.to_on, formatDate);
    return {
      main: disqualificationStageLabel(row.record, formatDate),
      sub: [
        disqualificationLengthLine(row.record),
        period ?? disqualificationTableLabel(row.record.table),
      ]
        .filter((part) => part && part !== "—")
        .join(" · "),
    };
  }
  const notice = row.record;
  if (notice.kind !== "license_action") {
    return { main: `Convicted ${formatDate(notice.event_on)}`, sub: null };
  }
  const action = notice.license_action
    ? (LICENSE_ACTION_LABEL[notice.license_action] ?? notice.license_action).toLowerCase()
    : null;
  return {
    main: action
      ? `License ${action}${notice.license_action_state ? ` by ${notice.license_action_state}` : ""}`
      : ATTENTION_KIND_LABEL.license_action,
    sub: periodLine(notice.license_action_from, notice.license_action_to, formatDate),
  };
};

/** The list's search: the driver's name, what happened, the type — as typed, any case. */
export const matchesSearch = (row: AttentionRow, query: string, formatDate: FormatDate) => {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const what = attentionWhat(row, formatDate);
  return [row.record.driver?.name, what.main, what.sub, ATTENTION_KIND_LABEL[attentionKind(row)]]
    .filter(Boolean)
    .some((text) => (text as string).toLowerCase().includes(needle));
};
