import { isAxiosError } from "axios";

import type { SafetyNextActionView, SafetyTone } from "@/entities/safety";
import { todayIso } from "@/entities/safety/lib/dates";
import type {
  AppSafetyDisputesSchemasDisputesCandidateRead as CandidateRead,
  ContestedLine,
  CourtRead,
  CrashDetail,
  DataQsRequestRead,
  DisputeCard,
  DisputeDetail,
  DocumentRead,
  ExistingDispute,
  InspectionRead,
  NextActionRead,
  OptionRead,
} from "@/shared/api/generated/models";
import { formatDate, formatMoney } from "@/shared/lib/format";

/* ------------------------------------------------------------------ dates */

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
const shortDateFormatter = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

/** "2026-11-18" or an ISO datetime → "Nov 18" (the chips' short date); "" when missing. */
export const formatShortDate = (value: string | null | undefined): string => {
  if (!value) return "";
  const m = DATE_ONLY.exec(value);
  const date = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(value);
  return Number.isNaN(date.getTime()) ? "" : shortDateFormatter.format(date);
};

/* ----------------------------------------------------------------- links */

/** A dispute's page. */
export const disputeHref = (uuid: string): string => `/safety/disputes/${uuid}`;

/** The contested record's page: the inspection (singular route) or the crash. */
export const disputeRecordHref = (record: Pick<DisputeCard["record"], "type" | "uuid">): string =>
  record.type === "crash" ? `/safety/crashes/${record.uuid}` : `/safety/inspection/${record.uuid}`;

/* ----------------------------------------------------------- status chips */

/**
 * Colour of the server-written `status_label` chip (design §5): closed by
 * `status`, open by the derived `stage` — a missing document is red, as on the
 * board's Status column (Figma 6255:101558).
 */
export const disputeStatusTone = (dispute: Pick<DisputeCard, "status" | "stage">): SafetyTone => {
  switch (dispute.status) {
    case "won":
    case "partly_won":
      return "success";
    case "lost":
      return "danger";
    case "withdrawn":
      return "neutral";
    default:
      break;
  }
  switch (dispute.stage) {
    case "ready_to_file":
    case "reconsideration_ready":
      return "attention";
    case "needs_document":
      return "danger";
    case "in_court":
      return "warning";
    case "waiting":
      return "info";
    default:
      return "neutral";
  }
};

/** `tracks[]` → the neutral track chips. */
export const TRACK_LABELS: Record<string, string> = {
  court: "Court",
  dataqs: "DataQs",
  dataqs_crash_review: "DataQs · crash review",
};

export const trackLabel = (track: string): string => TRACK_LABELS[track] ?? track;

/** The card's points text: at stake while open, removed when won, "stay" when lost. */
export const disputePointsText = (
  dispute: Pick<DisputeCard, "status" | "points_at_stake" | "points_removed" | "points_stay">,
): { text: string; tone: "warning" | "success" | "secondary" } | null => {
  switch (dispute.status) {
    case "open":
      return { text: `${dispute.points_at_stake ?? 0} at stake`, tone: "warning" };
    case "won":
    case "partly_won":
      return { text: `${dispute.points_removed ?? 0} removed`, tone: "success" };
    case "lost":
      return { text: `${dispute.points_stay ?? 0} stay`, tone: "secondary" };
    default:
      return null;
  }
};

/* --------------------------------------------------------- contested box */

/**
 * A contested line's points (Figma "12 points"): `null` = depends on the code;
 * won lines show what no longer counts, "−7 points" — the server already
 * sends that one negative, so the sign is written once.
 */
export const contestedPointsText = (points: number | null | undefined, won: boolean): string => {
  if (points === null || points === undefined) return "depends on the code";
  const n = Math.abs(points);
  const text = `${n} ${n === 1 ? "point" : "points"}`;
  return won && n > 0 ? `−${text}` : text;
};

/** The points' colour: red while they count (open, lost), green once removed, muted when withdrawn. */
export const contestedPointsTone = (status: string): SafetyTone => {
  if (status === "won" || status === "partly_won") return "success";
  if (status === "withdrawn") return "muted";
  return "danger";
};

/** The unit a violation was written on ("Truck 260", "Trailer 5307", "Driver"). */
const violationUnitLabel = (
  violation: NonNullable<InspectionRead["violations"]>[number],
  inspection: InspectionRead,
): string => {
  if (violation.unit_position == null) return "Driver";
  const unit = inspection.equipment?.find((e) => e.unit_position === violation.unit_position);
  if (unit?.unit_kind === "truck") {
    const number = unit.matched_truck?.truck_number ?? unit.company_unit_number;
    return number ? `Truck ${number}` : "Truck";
  }
  if (unit?.unit_kind === "trailer") {
    const number = unit.matched_trailer?.trailer_number ?? unit.company_unit_number;
    return number ? `Trailer ${number}` : "Trailer";
  }
  return violation.unit?.trim()
    ? `Unit ${violation.unit.trim()}`
    : `Unit ${violation.unit_position}`;
};

/**
 * A contested violation's second line, from the inspection (Figma 6267:103459):
 * "Truck 260 · not out of service · Vehicle Maintenance, severity 4". Null for
 * a crash or a whole-inspection line, or before the inspection is read.
 */
export const contestedLineDetail = (
  line: Pick<ContestedLine, "violation_uuid">,
  inspection: InspectionRead | null | undefined,
): string | null => {
  if (!line.violation_uuid || !inspection) return null;
  const violation = inspection.violations?.find((v) => v.uuid === line.violation_uuid);
  if (!violation) return null;
  const basic = [
    violation.basic_name?.trim() || null,
    violation.severity_weight != null ? `severity ${violation.severity_weight}` : null,
  ]
    .filter(Boolean)
    .join(", ");
  return [
    violationUnitLabel(violation, inspection),
    violation.out_of_service ? "out of service" : "not out of service",
    basic || null,
  ]
    .filter(Boolean)
    .join(" · ");
};

const placeOf = (place: {
  location?: string | null;
  city?: string | null;
  state?: string | null;
}): string | null =>
  [place.location, place.city, place.state]
    .map((p) => p?.trim())
    .filter(Boolean)
    .join(", ") || null;

/** `level_2` → "Level 2". */
const levelLabel = (level: string | null | undefined): string | null => {
  const n = level?.match(/^level_(\d)$/)?.[1];
  return n ? `Level ${n}` : null;
};

/**
 * The contested record's 12px line (Figma 6258:102763): the link's text
 * ("Inspection CO1616271297") and the facts after it — the date, then, once
 * the record is read, the place, the level and the driver ("Oct 07, 2026 ·
 * Limon port of entry, I-70 W, CO · Level 2 · Hannah Fischer").
 */
export const disputeRecordLine = (
  record: Pick<DisputeDetail["record"], "type" | "report_number" | "occurred_on">,
  read: { inspection?: InspectionRead | null; crash?: CrashDetail | null },
): { link: string; facts: string } => {
  const noun = record.type === "crash" ? "Crash" : "Inspection";
  const link = record.report_number ? `${noun} ${record.report_number}` : noun;
  const date = record.occurred_on ? formatDate(record.occurred_on) : null;
  let rest: (string | null)[] = [];
  if (record.type === "crash" && read.crash) {
    rest = [placeOf(read.crash), read.crash.driver?.full_name?.trim() || null];
  } else if (record.type !== "crash" && read.inspection) {
    const inspection = read.inspection;
    rest = [
      placeOf(inspection),
      levelLabel(inspection.inspection_level),
      inspection.first_driver?.full_name?.trim() || null,
    ];
  }
  return { link, facts: [date, ...rest].filter(Boolean).join(" · ") };
};

/** The driver's violation charge as the pay rules hold it (BAC-504). */
const DRIVER_CHARGE_STATE_LABELS: Record<string, string> = {
  on_hold: "on hold",
  pending: "pending",
  approved: "approved",
  waived: "waived",
};

/** "$300.00 on hold" — the charge's amount and where the pay rules have it; null without one. */
export const driverChargeText = (
  charge: DisputeDetail["driver_charge"] | undefined,
): string | null => {
  if (!charge) return null;
  const state = DRIVER_CHARGE_STATE_LABELS[charge.state] ?? charge.state.replaceAll("_", " ");
  return `${formatMoney(charge.amount)} ${state}`;
};

/**
 * The top panel's fact strip (Figma 6258:102741): Points, Decided by, the
 * driver's charge ("$300.00 on hold", BAC-504) and the target date — Closed
 * once decided. A fact the dispute has nothing for is left out.
 */
export const disputeFactStrip = (dispute: DisputeDetail): { label: string; value: string }[] => {
  const items: { label: string; value: string }[] = [];
  const points = disputePointsText(dispute);
  if (points) items.push({ label: "Points", value: points.text });
  const decidedBy = disputeDecidedBy(dispute);
  if (decidedBy) items.push({ label: "Decided by", value: decidedBy });
  const charge = driverChargeText(dispute.driver_charge);
  if (charge) items.push({ label: "Driver charge", value: charge });
  items.push(
    dispute.status === "open"
      ? { label: "Target date", value: formatDate(dispute.target_date) }
      : { label: "Closed", value: formatDate(dispute.closed_at) },
  );
  return items;
};

/* ----------------------------------------------------------------- court */

export const COURT_OUTCOME_OPTIONS = [
  { value: "dismissed", label: "Dismissed, no fine" },
  { value: "not_guilty", label: "Found not guilty" },
  { value: "different_charge", label: "Convicted of a different charge" },
  { value: "convicted", label: "Convicted" },
  { value: "dismissed_with_fine", label: "Dismissed with a fine" },
] as const;

export type CourtOutcomeValue = (typeof COURT_OUTCOME_OPTIONS)[number]["value"];

/** Outcomes that close the dispute as lost (no DataQs request). */
export const isLosingCourtOutcome = (outcome: string): boolean =>
  outcome === "convicted" || outcome === "dismissed_with_fine";

/** The court block's header chip. */
export const courtChip = (court: CourtRead): { label: string; tone: SafetyTone } => {
  switch (court.outcome) {
    case "dismissed":
    case "not_guilty":
      return { label: "Won in court", tone: "success" };
    case "different_charge":
      return { label: "Different charge", tone: "success" };
    case "convicted":
      return { label: "Convicted", tone: "danger" };
    case "dismissed_with_fine":
      return { label: "Dismissed with a fine", tone: "danger" };
    default:
      break;
  }
  const date = formatShortDate(court.court_at);
  if (!date) return { label: "No court date yet", tone: "warning" };
  const days = court.days_until;
  if (days === null || days === undefined || days < 0) {
    return { label: `Court ${date}`, tone: "warning" };
  }
  return { label: `Court ${date} · ${days} ${days === 1 ? "day" : "days"}`, tone: "warning" };
};

/** `court.lawyer`: the company contact picked as the lawyer (backend answer 6). */
export type CourtLawyer = {
  uuid: string | null;
  name: string | null;
  firm: string | null;
  phone: string | null;
  email: string | null;
};

const stringAt = (source: Record<string, unknown>, key: keyof CourtLawyer): string | null => {
  const value = source[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
};

/** `court.lawyer` is a plain dict `{uuid, name, firm, phone, email}`; `null` when none is set. */
export const courtLawyer = (lawyer: CourtRead["lawyer"]): CourtLawyer | null => {
  if (!lawyer || typeof lawyer !== "object") return null;
  return {
    uuid: stringAt(lawyer, "uuid"),
    name: stringAt(lawyer, "name"),
    firm: stringAt(lawyer, "firm"),
    phone: stringAt(lawyer, "phone"),
    email: stringAt(lawyer, "email"),
  };
};

/** "Dana Hale, Hale & Ruiz Traffic Law · (555) 014-2207 · dana@haleruiz.com". */
export const lawyerLine = (lawyer: CourtRead["lawyer"]): string | null => {
  const l = courtLawyer(lawyer);
  if (!l) return null;
  const who = [l.name, l.firm].filter(Boolean).join(", ");
  const line = [who || null, l.phone, l.email].filter(Boolean).join(" · ");
  return line || null;
};

/** The lawyer's contact uuid, to prefill the picker (sent back as `lawyer_contact_uuid`). */
export const lawyerUuid = (lawyer: CourtRead["lawyer"]): string | null =>
  courtLawyer(lawyer)?.uuid ?? null;

/** "$350 flat · company pays". `null` when no fee is stored. */
export const feeLine = (court: CourtRead): string | null => {
  if (court.fee_amount === null || court.fee_amount === undefined || court.fee_amount === "") {
    return null;
  }
  const parts = [formatMoney(court.fee_amount)];
  if (court.fee_type === "hourly") parts[0] = `${parts[0]} an hour`;
  else if (court.fee_type === "flat") parts[0] = `${parts[0]} flat`;
  if (court.fee_paid_by === "company") parts.push("company pays");
  else if (court.fee_paid_by === "driver") parts.push("driver pays");
  return parts.join(" · ");
};

/** "Citation 88317204 · $185". `null` when nothing about the ticket is stored. */
export const ticketLine = (court: CourtRead): string | null => {
  const parts: string[] = [];
  if (court.citation_number) parts.push(`Citation ${court.citation_number}`);
  if (court.citation_amount) parts.push(formatMoney(court.citation_amount));
  return parts.length ? parts.join(" · ") : null;
};

/* ---------------------------------------------------------------- DataQs */

const isReconsideration = (request: DataQsRequestRead | null | undefined): boolean =>
  request?.request_kind === "reconsideration";

/**
 * The DataQs panel's title: "DataQs request", "DataQs crash review", and
 * " · reconsideration" on one. No "2 ·": the court panel sits beside it.
 */
export const dataqsBlockTitle = (dispute: Pick<DisputeDetail, "tracks" | "dataqs">): string => {
  const name = dispute.tracks.includes("dataqs_crash_review")
    ? "DataQs crash review"
    : "DataQs request";
  return isReconsideration(dispute.dataqs) ? `${name} · reconsideration` : name;
};

/** The DataQs block's chip (design §3 "Chip + status text per state"). */
export const dataqsChip = (
  dispute: Pick<DisputeDetail, "tracks" | "dataqs" | "court">,
): { label: string; tone: SafetyTone } => {
  const request = dispute.dataqs;
  if (!request) {
    if (dispute.court && !dispute.court.outcome)
      return { label: "Waits for court", tone: "neutral" };
    return { label: "No request yet", tone: "neutral" };
  }
  const recon = isReconsideration(request);
  switch (request.status) {
    case "draft": {
      const missing = request.missing_evidence?.length ?? 0;
      if (missing > 0) {
        // Red, as the frame's chip (Figma 6258:102770) and the board's "Needs a document".
        return { label: `Missing ${missing} ${missing === 1 ? "file" : "files"}`, tone: "danger" };
      }
      return { label: recon ? "Reconsideration ready" : "Draft ready", tone: "attention" };
    }
    case "filed":
    case "under_review": {
      if (recon) return { label: "Reconsideration filed", tone: "info" };
      const date = formatShortDate(request.filed_at);
      return { label: date ? `Filed ${date}` : "Filed", tone: "info" };
    }
    case "accepted":
      return {
        label: dispute.tracks.includes("dataqs_crash_review") ? "Not preventable" : "Accepted",
        tone: "success",
      };
    case "denied":
      return { label: "Denied", tone: "danger" };
    case "withdrawn":
      return { label: "Withdrawn", tone: "neutral" };
    default:
      return { label: request.status, tone: "neutral" };
  }
};

/** Who decides: the draft's reviewer, else FMCSA (design: `{reviewer} removed it`). */
export const dataqsReviewer = (request: DataQsRequestRead | null | undefined): string =>
  request?.draft?.reviewer || "FMCSA";

/** Lower-cases the first letter of a sentence-case name, but never an acronym's ("ELD log"). */
const lowerFirst = (text: string): string =>
  !text || /^[A-Z]{2}/.test(text) ? text : text.charAt(0).toLowerCase() + text.slice(1);

/** The upload button of a missing evidence slot: "Upload the police crash report". */
export const evidenceUploadLabel = (name: string | null | undefined): string =>
  name?.trim() ? `Upload ${lowerFirst(name.trim())}` : "Upload the evidence";

const DATAQS_STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  filed: "Filed",
  under_review: "Under review",
  accepted: "Accepted",
  denied: "Denied",
  withdrawn: "Withdrawn",
};

/** One row of the DataQs history: "Reconsideration · Denied · 2026-1187402". */
export const dataqsHistoryLine = (request: DataQsRequestRead): string => {
  const kind = isReconsideration(request) ? "Reconsideration" : "Request";
  const status = DATAQS_STATUS_LABELS[request.status] ?? request.status;
  return [kind, status, request.dataqs_request_number || null].filter(Boolean).join(" · ");
};

/* ------------------------------------------------------------ record page */

/** The page's title (Q1): "DSP-2026-019 · It didn't happen: 393.47A-BCFSAD". */
export const disputeTitle = (dispute: Pick<DisputeDetail, "number" | "title">): string =>
  dispute.title ? `${dispute.number} · ${dispute.title}` : dispute.number;

/** The request's type as DataQs names it ("Violation incorrect or didn't occur"); null without a request. */
export const dataqsRequestType = (request: DataQsRequestRead | null | undefined): string | null =>
  request?.draft?.request_type || request?.request_type || null;

/**
 * Who decides now: the court while a ticket waits on its result, else the
 * DataQs reviewer the draft names ("Colorado State Patrol"); null when
 * neither is known yet.
 */
/** The route that decides now (BAC-501) — the board's line under who decides. */
export const DECIDED_VIA_LABELS: Record<string, string> = {
  dataqs: "Through DataQs",
  court: "In court",
  crash_review: "FMCSA crash review",
};

export const decidedViaLabel = (via: string | null | undefined): string | null =>
  via ? (DECIDED_VIA_LABELS[via] ?? via) : null;

/**
 * Who decides now: the backend's `decided_by` (BAC-501 — the court's name
 * while a ticket waits on its result, else the DataQs reviewer); a read
 * without it falls back to its court and request, as before.
 */
export const disputeDecidedBy = (
  dispute: Pick<DisputeCard, "decided_by"> & Partial<Pick<DisputeDetail, "court" | "dataqs">>,
): string | null => {
  if (dispute.decided_by) return dispute.decided_by;
  if (dispute.court && !dispute.court.outcome) return dispute.court.court_name || "The court";
  return dispute.dataqs?.draft?.reviewer || null;
};

/**
 * The board's Description second line (Figma 6255:101558): the backend's
 * record line, then the place and the driver (BAC-501) — "Inspection
 * C01616271297 · Oct 7, 2026 · Limon, CO · Hannah Fischer". A part the line
 * already carries is not repeated: a crash's line comes as "Crash · Limon, CO
 * · Oct 2, 2026" while `place` is "Limon, CO" too.
 */
export const disputeBoardRecordLine = (
  record: Pick<DisputeCard["record"], "line" | "place" | "driver">,
): string => {
  const line = record.line.trim();
  // Whole segments, not substrings: a state like "IN" sits inside "Inspection".
  const segments = new Set(line.split("·").map((part) => part.trim().toLowerCase()));
  const extras = [record.place?.trim(), record.driver?.full_name?.trim()].filter(
    (part): part is string =>
      typeof part === "string" && part.length > 0 && !segments.has(part.toLowerCase()),
  );
  return [line, ...extras].filter(Boolean).join(" · ");
};

/**
 * A "Not disputed" card's third line (Figma 6301:104947, BAC-505): "Next: Get
 * the ELD log · Nov 4 · Owner Rachel Kim" — "Not set" and "—" until someone
 * sets them.
 */
export const candidateMetaLine = (
  candidate: Pick<CandidateRead, "owner" | "next_action">,
): string => {
  const next = disputeNextLines(candidate.next_action);
  const step = next ? [next.main, next.sub].filter(Boolean).join(" · ") : "Not set";
  return `Next: ${step} · Owner ${candidate.owner?.full_name?.trim() || "—"}`;
};

/**
 * The board's Next cell (BAC-502): the step over its day — "Get the pre-trip
 * records" / "Nov 4"; a step with no words shows the day alone. Null when the
 * dispute has none (none set, done, or closed).
 */
export const disputeNextLines = (
  next: NextActionRead | null | undefined,
): { main: string; sub: string | null } | null => {
  if (!next) return null;
  const day = formatShortDate(next.date);
  const text = next.text?.trim();
  if (text) return { main: text, sub: day || null };
  return day ? { main: day, sub: null } : null;
};

/**
 * The DataQs request's line in Dispute info: "Not filed yet" while drafted,
 * "2026-1234567 · filed Nov 4" once filed, "Accepted · 2026-1234567" once
 * decided.
 */
export const dataqsRequestLine = (request: DataQsRequestRead): string => {
  const number = request.dataqs_request_number || null;
  switch (request.status) {
    case "draft":
      return "Not filed yet";
    case "filed":
    case "under_review": {
      const filed = formatShortDate(request.filed_at);
      return [number ?? "Filed", filed ? `filed ${filed}` : null].filter(Boolean).join(" · ");
    }
    default:
      return [DATAQS_STATUS_LABELS[request.status] ?? request.status, number]
        .filter(Boolean)
        .join(" · ");
  }
};

export interface DisputeInfoRow {
  label: string;
  value: string;
  /** The Status row's colour (the board's Status column). */
  tone?: SafetyTone;
}

/**
 * The rail's Dispute info (Figma 6258:102904), top to bottom: Status (Q-D1,
 * not in the frame), Number, Track, Request type, Decided by, DataQs request,
 * Owner, Opened, then Target date while open or Closed once decided, then —
 * while open — Next action ("Get the pre-trip records · Nov 4", "Not set"
 * until someone sets one; BAC-502). A row the dispute has nothing for (no
 * request yet, no reviewer) is left out.
 */
export const disputeInfoRows = (dispute: DisputeDetail): DisputeInfoRow[] => {
  const rows: DisputeInfoRow[] = [
    { label: "Status", value: dispute.status_label, tone: disputeStatusTone(dispute) },
    { label: "Number", value: dispute.number },
  ];
  if (dispute.tracks.length > 0) {
    rows.push({ label: "Track", value: dispute.tracks.map(trackLabel).join(", ") });
  }
  const requestType = dataqsRequestType(dispute.dataqs);
  if (requestType) rows.push({ label: "Request type", value: requestType });
  const decidedBy = disputeDecidedBy(dispute);
  if (decidedBy) rows.push({ label: "Decided by", value: decidedBy });
  if (dispute.dataqs) {
    rows.push({ label: "DataQs request", value: dataqsRequestLine(dispute.dataqs) });
  }
  rows.push(
    { label: "Owner", value: dispute.owner?.full_name || "—" },
    { label: "Opened", value: formatDate(dispute.opened_at) },
    dispute.status === "open"
      ? { label: "Target date", value: formatDate(dispute.target_date) }
      : { label: "Closed", value: formatDate(dispute.closed_at) },
  );
  if (dispute.status === "open") {
    const next = disputeNextLines(dispute.next_action);
    rows.push({
      label: "Next action",
      value: next ? [next.main, next.sub].filter(Boolean).join(" · ") : "Not set",
    });
  }
  return rows;
};

/**
 * The rail's Next action card (BAC-502): the step set by hand and its day —
 * nothing is worked out for a dispute, so it is always `manual` and Mark done
 * applies; a step without words reads "Next step". Null when none is set,
 * done, or the dispute is closed.
 */
export const disputeNextActionView = (
  dispute: Pick<DisputeDetail, "next_action">,
  now: Date = new Date(),
): SafetyNextActionView | null => {
  const next = dispute.next_action;
  if (!next) return null;
  return {
    date: next.date,
    text: next.text?.trim() || "Next step",
    manual: true,
    late: next.date < todayIso(now),
  };
};

export interface DataqsAttachedRow {
  key: string;
  name: string;
  /** The file on the dispute, else why the reviewer needs it. */
  sub: string | null;
  /** On the dispute (a green dot), else still to attach (grey). */
  onFile: boolean;
}

/**
 * "Attached to the request" (Figma 6267:103771): the files the request waits
 * on — on the dispute or not yet — then what the draft says to attach beside
 * them, each with why. A suggested document that is also an evidence slot is
 * listed once.
 */
export const dataqsAttachedRows = (request: DataQsRequestRead): DataqsAttachedRow[] => {
  const draft = request.draft;
  if (!draft) return [];
  const evidence = draft.evidence ?? [];
  const rows: DataqsAttachedRow[] = evidence.map((slot) => ({
    key: `evidence-${slot.key}`,
    name: slot.name,
    sub: slot.file_uuid ? (slot.file_name ?? "On file") : slot.why?.trim() || "Not on file yet",
    onFile: Boolean(slot.file_uuid),
  }));
  const named = new Set(evidence.map((slot) => slot.name.trim().toLowerCase()));
  (draft.attachments ?? []).forEach((attachment, i) => {
    if (named.has(attachment.name.trim().toLowerCase())) return;
    const why = attachment.why?.trim() || null;
    rows.push({
      key: `attachment-${i}`,
      name: attachment.name,
      sub: attachment.required === false ? [why, "Optional."].filter(Boolean).join(" ") : why,
      onFile: false,
    });
  });
  return rows;
};

/* ------------------------------------------------------------ record card */

export interface DisputeRecordCardRow {
  key: string;
  label: string;
  value: string;
  sub: string | null;
  /** The record's page — the Inspection / Crash row's value is a link. */
  href?: string;
}

/** How the driver was found (§33 link method), as the card's sub line. */
const DRIVER_LINK_LINES: Record<string, string> = {
  eld_log: "matched by ELD log",
  truck_assignment: "matched by the truck assignment",
  driver_upload: "from the driver's upload",
  manual: "set by a person",
};

/** How a unit on the report was matched to the fleet. */
const UNIT_MATCH_LINES: Record<string, string> = {
  vin: "matched by VIN",
  plate: "matched by plate",
  unit_number: "matched by unit number",
  none: "Not in your fleet",
};

/** "Limon port of entry, I-70 W" over "CO" — the place, else the city and state alone. */
const whereRow = (place: {
  location?: string | null;
  city?: string | null;
  state?: string | null;
}): DisputeRecordCardRow | null => {
  const location = place.location?.trim() || null;
  const cityState =
    [place.city, place.state]
      .map((p) => p?.trim())
      .filter(Boolean)
      .join(", ") || null;
  const value = location ?? cityState;
  return value ? { key: "where", label: "Where", value, sub: location ? cityState : null } : null;
};

/**
 * The rail's record card (Figma 6258:102949), from the record's own read:
 * for an inspection ("The violation", "The inspection" when no one line is
 * contested) the inspection (link · date · level),
 * where, the driver and how they were found, the truck and trailer and how
 * they were matched, then each contested violation (code · BASIC · severity ·
 * out of service); for a crash ("The crash") the crash, where, the driver and
 * the units. A fact the record lacks is left out; the frame's "Company
 * The driver's contract type ("Company driver") and the truck's make come with the detail reads (BAC-506).
 */
export const disputeRecordCard = (
  dispute: Pick<DisputeDetail, "record" | "contested">,
  read: { inspection?: InspectionRead | null; crash?: CrashDetail | null },
): { title: string; rows: DisputeRecordCardRow[] } | null => {
  const href = disputeRecordHref(dispute.record);
  const rows: (DisputeRecordCardRow | null)[] = [];

  if (dispute.record.type === "crash") {
    const crash = read.crash;
    if (!crash) return null;
    rows.push(
      {
        key: "record",
        label: "Crash",
        value: crash.report_number?.trim() || "No report number",
        sub: crash.occurred_on ? formatDate(crash.occurred_on) : null,
        href,
      },
      whereRow(crash),
      crash.driver?.full_name
        ? {
            key: "driver",
            label: "Driver",
            value: crash.driver.full_name,
            sub: crash.driver.contract_type_label?.trim() || null,
          }
        : null,
      crash.truck?.truck_number
        ? {
            key: "truck",
            label: "Truck",
            value: crash.truck.truck_number,
            sub: crash.truck.make?.trim() || null,
          }
        : null,
      crash.trailer?.trailer_number
        ? { key: "trailer", label: "Trailer", value: crash.trailer.trailer_number, sub: null }
        : null,
    );
    return { title: "The crash", rows: rows.filter((r): r is DisputeRecordCardRow => r !== null) };
  }

  const inspection = read.inspection;
  if (!inspection) return null;
  const unit = (kind: "truck" | "trailer") =>
    inspection.equipment?.find((e) => e.unit_kind === kind) ?? null;
  const truck = unit("truck");
  const trailer = unit("trailer");
  const truckNumber =
    truck?.matched_truck?.truck_number ??
    truck?.company_unit_number ??
    inspection.truck?.truck_number;
  const trailerNumber =
    trailer?.matched_trailer?.trailer_number ??
    trailer?.company_unit_number ??
    inspection.trailer?.trailer_number;
  const driver = inspection.first_driver?.full_name?.trim();
  // The driver's contract and the truck's make ride on the detail reads
  // (BAC-506); the make follows where the shown number came from — a report
  // unit not in the fleet has none.
  const contract = inspection.first_driver?.contract_type_label?.trim() || null;
  const make =
    (truck?.matched_truck?.truck_number
      ? truck.matched_truck.make
      : truck?.company_unit_number
        ? null
        : inspection.truck?.make
    )?.trim() || null;

  rows.push(
    {
      key: "record",
      label: "Inspection",
      value: inspection.report_number?.trim() || "No report number",
      sub:
        [
          inspection.inspection_date ? formatDate(inspection.inspection_date) : null,
          levelLabel(inspection.inspection_level),
        ]
          .filter(Boolean)
          .join(" · ") || null,
      href,
    },
    whereRow(inspection),
    driver
      ? {
          key: "driver",
          label: "Driver",
          value: driver,
          sub:
            [contract, DRIVER_LINK_LINES[inspection.driver_link_method ?? ""]]
              .filter(Boolean)
              .join(" · ") || null,
        }
      : null,
    truckNumber
      ? {
          key: "truck",
          label: "Truck",
          value: truckNumber,
          sub:
            [make, truck ? UNIT_MATCH_LINES[truck.match_method] : null]
              .filter(Boolean)
              .join(" · ") || null,
        }
      : null,
    trailerNumber
      ? {
          key: "trailer",
          label: "Trailer",
          value: trailerNumber,
          sub: trailer ? (UNIT_MATCH_LINES[trailer.match_method] ?? null) : null,
        }
      : null,
  );
  for (const line of dispute.contested) {
    const violation = inspection.violations?.find((v) => v.uuid === line.violation_uuid);
    if (!violation) continue;
    rows.push({
      key: `violation-${violation.uuid}`,
      label: "Violation",
      value: violation.code,
      sub:
        [
          violation.basic_name?.trim() || null,
          violation.severity_weight != null ? `severity ${violation.severity_weight}` : null,
          violation.out_of_service ? "out of service" : "not out of service",
        ]
          .filter(Boolean)
          .join(" · ") || null,
    });
  }
  const violations = rows.filter((r) => r?.label === "Violation").length;
  return {
    // A whole-inspection dispute (not ours, a duplicate) contests no one line.
    title:
      violations > 1 ? "The violations" : violations === 1 ? "The violation" : "The inspection",
    rows: rows.filter((r): r is DisputeRecordCardRow => r !== null),
  };
};

/* -------------------------------------------------------------- next step */

/** What the next-step panel asks for: one kind per stage, each with its own action. */
export type DisputeNextStepKind =
  "upload" | "file" | "waiting" | "court" | "reconsider" | "drafting" | "closed";

export interface DisputeNextStep {
  kind: DisputeNextStepKind;
  title: string;
  line: string;
}

const CLOSED_TITLES: Record<string, string> = {
  won: "Won",
  partly_won: "Partly won",
  lost: "Lost",
  withdrawn: "Withdrawn",
};

/**
 * The next-step panel (Figma 6267:103466 — the frame draws the missing-file
 * stage, "Upload records from before the inspection"; the other stages' words
 * are ours): what the dispute waits on and what moves it.
 *
 * - `upload` — the draft misses a required file: its name and why;
 * - `file` — the draft is complete: file it in DataQs, enter the number;
 * - `waiting` — filed with the reviewer: the server's status line, else ours;
 * - `court` — a ticket waits on its court result;
 * - `reconsider` — lost, and one reconsideration is still allowed;
 * - `drafting` — open, but no request is drafted yet;
 * - `closed` — decided or withdrawn: the outcome or the reason, else the server's
 *   status line ("Accepted Nov 20 after 16 days."), else the lines' note.
 */
export const disputeNextStep = (dispute: DisputeDetail): DisputeNextStep => {
  const request = dispute.dataqs ?? null;
  const reviewer = dataqsReviewer(request);
  const recon = isReconsideration(request);

  if (dispute.status !== "open") {
    if (dispute.status === "lost" && dispute.can_reconsider) {
      return {
        kind: "reconsider",
        title: `Ask ${reviewer} to look again`,
        line: "You can ask once for a reconsideration. Bring something the reviewer didn’t see. FMCSA has proposed that the officer who wrote the violation, and that officer’s supervisor, stay out of the reconsideration; that rule isn’t final yet.",
      };
    }
    const line =
      (dispute.status === "withdrawn" ? dispute.withdraw_reason : dispute.outcome_note)?.trim() ||
      dispute.dataqs_status_text?.trim() ||
      dispute.contested.find((l) => l.note)?.note ||
      dispute.status_label;
    return {
      kind: "closed",
      title: CLOSED_TITLES[dispute.status] ?? dispute.status_label,
      line,
    };
  }

  if (dispute.stage === "in_court" && dispute.court) {
    const court = dispute.court;
    const decides = court.court_name
      ? `${court.court_name} decides the ticket first.`
      : "The court decides the ticket first.";
    return {
      kind: "court",
      title: court.court_at ? `Court on ${formatDate(court.court_at)}` : "Waiting on the court",
      line: `${decides} Save its result after the hearing; DataQs then records it with the certified court papers.`,
    };
  }

  if (dispute.stage === "needs_document" && request) {
    const missing = request.missing_evidence ?? [];
    const only = missing.length === 1 ? missing[0] : null;
    // The stage can name no file (a slot just filled, the stage not moved yet):
    // then the Documents tab is where the evidence goes.
    if (missing.length === 0) {
      return {
        kind: "upload",
        title: "Add the evidence",
        line: `Everything else is ready. ${reviewer} decides from what’s attached; add the files on the Documents tab.`,
      };
    }
    const why = `Everything else is ready. ${reviewer} decides from what’s attached, so the request waits on ${only ? "this file" : "these files"}.`;
    return {
      kind: "upload",
      title: only ? evidenceUploadLabel(only.name) : `Upload ${missing.length} files`,
      line: only?.why?.trim() || why,
    };
  }

  if (dispute.stage === "ready_to_file" || dispute.stage === "reconsideration_ready") {
    return {
      kind: "file",
      title: recon ? "File the reconsideration in DataQs" : "File the request in DataQs",
      line: "The request and its files are ready. Three steps, then Rooler watches for the decision.",
    };
  }

  if (dispute.stage === "waiting" && request) {
    const filed = formatShortDate(request.filed_at);
    const number = request.dataqs_request_number;
    const ours = `Filed${filed ? ` ${filed}` : ""}${number ? ` as ${number}` : ""}. Record the decision when ${reviewer} answers.`;
    return {
      kind: "waiting",
      title: `Waiting on ${reviewer}`,
      line: dispute.dataqs_status_text?.trim() || ours,
    };
  }

  return {
    kind: "drafting",
    title: "The request isn’t drafted yet",
    line: "Rooler drafts it from the record and its files. Add what you have on the Documents tab.",
  };
};

/* -------------------------------------------------------------- timeline */

/** A timeline entry's kind → the Activity feed's glyph group (Figma has no Activity frame). */
export type TimelineCategory =
  "note" | "opened" | "document" | "dataqs" | "court" | "corrected" | "closed" | "event";

export const TIMELINE_CATEGORY_LABELS: Record<TimelineCategory, string> = {
  note: "Note",
  opened: "Opened",
  document: "Document",
  dataqs: "DataQs",
  court: "Court",
  corrected: "Record corrected",
  closed: "Closed",
  event: "Update",
};

/** The handoff's domain events (04-disputes §realtime) grouped for the feed's glyphs. */
export const timelineCategory = (kind: string): TimelineCategory => {
  if (kind === "note" || kind === "dispute.note_added") return "note";
  if (kind === "dispute.opened") return "opened";
  if (kind === "dispute.document_added") return "document";
  if (kind.startsWith("dataq.") || kind === "dispute.reconsideration_drafted") return "dataqs";
  if (
    kind === "dispute.lawyer_assigned" ||
    kind === "dispute.court_date_set" ||
    kind === "dispute.payment_hold_set" ||
    kind === "dispute.court_result_recorded"
  ) {
    return "court";
  }
  if (kind === "violation.corrected") return "corrected";
  if (kind === "dispute.closed" || kind === "dispute.withdrawn") return "closed";
  return "event";
};

/** The feed glyph's colour: green once the record is corrected, else the quiet default. */
export const timelineFeedTone = (kind: string): "neutral" | "done" =>
  timelineCategory(kind) === "corrected" ? "done" : "neutral";

/** "Note · by Rachel Kim", "DataQs · by Rooler" — the card's tertiary line. */
export const timelineMetaLine = (entry: {
  kind: string;
  who?: { full_name?: string | null } | null;
}): string =>
  `${TIMELINE_CATEGORY_LABELS[timelineCategory(entry.kind)]} · by ${entry.who?.full_name?.trim() || "Rooler"}`;

/* -------------------------------------------------------------- documents */

export type DisputeDocumentFolderKey = "evidence" | "court" | "other";

export interface DisputeDocumentFolder {
  key: DisputeDocumentFolderKey;
  title: string;
  /** Newest first. */
  files: DocumentRead[];
  /** "3 files · Uploaded Oct 03, 2026", or "No files yet" — the other pages' tile line. */
  subline: string;
}

const fileCount = (n: number) => `${n} file${n === 1 ? "" : "s"}`;

/** `DocumentRead.kind` (BAC-507) → the tile it sits on. */
const DOCUMENT_KIND_FOLDERS: Record<string, DisputeDocumentFolderKey> = {
  dataqs_evidence: "evidence",
  court_papers: "court",
  other: "other",
};

/**
 * The Documents tab's folders (Q-D4: the claim / crash tiles): DataQs
 * evidence, Court papers, Other — by each file's `kind`, which the backend
 * derives from use on every read (BAC-507). A read without kinds (an older
 * spec) files each document where the dispute uses it: an evidence slot of
 * any request's draft, the court result's papers, else Other.
 */
export const disputeDocumentFolders = (
  dispute: Pick<DisputeDetail, "documents" | "dataqs" | "dataqs_history" | "court">,
): DisputeDocumentFolder[] => {
  const evidence = new Set<string>();
  for (const request of [dispute.dataqs, ...(dispute.dataqs_history ?? [])]) {
    for (const slot of request?.draft?.evidence ?? [])
      if (slot.file_uuid) evidence.add(slot.file_uuid);
  }
  const papers = dispute.court?.court_papers_file_uuid ?? null;
  const sorted = [...dispute.documents].sort((a, b) =>
    (b.created_at ?? "").localeCompare(a.created_at ?? ""),
  );
  const folderOf = (doc: DocumentRead): DisputeDocumentFolderKey =>
    (doc.kind && DOCUMENT_KIND_FOLDERS[doc.kind]) ||
    (doc.uuid === papers ? "court" : evidence.has(doc.uuid) ? "evidence" : "other");
  const folders: { key: DisputeDocumentFolderKey; title: string }[] = [
    { key: "evidence", title: "DataQs evidence" },
    { key: "court", title: "Court papers" },
    { key: "other", title: "Other" },
  ];
  return folders.map((folder) => {
    const files = sorted.filter((doc) => folderOf(doc) === folder.key);
    const newest = files[0]?.created_at;
    return {
      ...folder,
      files,
      subline:
        files.length === 0
          ? "No files yet"
          : newest
            ? `${fileCount(files.length)} · Uploaded ${formatDate(newest)}`
            : fileCount(files.length),
    };
  });
};

/* --------------------------------------------------------- new dispute */

export const OPTION_GROUP_ORDER = ["Remove", "Correct", "Court", "Review"] as const;

/** Options grouped Remove / Correct / Court / Review (unknown groups last, in order seen). */
export const groupDisputeOptions = (
  options: readonly OptionRead[],
): { group: string; options: OptionRead[] }[] => {
  const groups = new Map<string, OptionRead[]>();
  for (const group of OPTION_GROUP_ORDER) groups.set(group, []);
  for (const option of options) {
    const list = groups.get(option.group) ?? [];
    list.push(option);
    groups.set(option.group, list);
  }
  return [...groups.entries()]
    .filter(([, list]) => list.length > 0)
    .map(([group, list]) => ({ group, options: list }));
};

export interface CodeLine {
  code: "same_code" | "unknown" | "saves" | "not_lower" | string;
  text: string;
  saves: number | null;
}

/** `OptionsRead.code_line` is a loose dict: `{code, text, saves?}`. */
export const parseCodeLine = (raw: unknown): CodeLine | null => {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  if (typeof record.text !== "string" || !record.text) return null;
  return {
    code: typeof record.code === "string" ? record.code : "",
    text: record.text,
    saves: typeof record.saves === "number" ? record.saves : null,
  };
};

/**
 * POST /disputes 409 "This one is already in DSP-…": `detail` is an object
 * `{message, dispute}`. Returns both so the panel can link to that dispute.
 */
export const parseExistingDisputeConflict = (
  error: unknown,
): { message: string; dispute: ExistingDispute } | null => {
  if (!isAxiosError(error) || error.response?.status !== 409) return null;
  const detail = (error.response.data as { detail?: unknown } | undefined)?.detail;
  if (!detail || typeof detail !== "object") return null;
  const { message, dispute } = detail as { message?: unknown; dispute?: unknown };
  if (typeof message !== "string" || !dispute || typeof dispute !== "object") return null;
  const d = dispute as Partial<ExistingDispute>;
  if (typeof d.uuid !== "string" || typeof d.number !== "string") return null;
  return {
    message,
    dispute: {
      uuid: d.uuid,
      number: d.number,
      title: typeof d.title === "string" ? d.title : "",
      status: typeof d.status === "string" ? d.status : "",
      can_reconsider: d.can_reconsider === true,
    },
  };
};

/** "DSP-2026-015 already covers this: “Speeding ticket” (open)." */
export const existingDisputeSentence = (dispute: ExistingDispute): string => {
  const base = `${dispute.number} already covers this: “${dispute.title}” (${dispute.status}).`;
  return dispute.can_reconsider ? `${base} You can ask for a reconsideration there.` : base;
};
