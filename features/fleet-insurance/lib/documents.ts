/**
 * Policy documents and the schedule check (`docs/guides/fleet/06`) — labels,
 * tones, readers for the loosely-typed parts of the payloads, the reading
 * poll and the two errors the screens branch on. Pure: no React, no client.
 */
import { isAxiosError } from "axios";

import type {
  AppFleetInsuranceSchemasDocumentsUnitRef,
  DocumentReview,
} from "@/shared/api/generated/models";

import type { InsuranceDocumentKind, InsuranceDocumentStatus, InsuranceTone } from "../model/types";
import { capitalize } from "@/shared/lib/format";

// ── Labels ────────────────────────────────────────────────────────────────

export const DOCUMENT_KIND_LABEL: Record<InsuranceDocumentKind, string> = {
  declarations: "Declarations page",
  vehicle_schedule: "Vehicle schedule",
  endorsement: "Endorsement",
};

export const DOCUMENT_KIND_OPTIONS = (
  Object.keys(DOCUMENT_KIND_LABEL) as InsuranceDocumentKind[]
).map((value) => ({ value, label: DOCUMENT_KIND_LABEL[value] }));

export const documentKindLabel = (kind: string | null | undefined): string =>
  kind ? (DOCUMENT_KIND_LABEL[kind as InsuranceDocumentKind] ?? humanize(kind)) : "—";

export const documentSourceLabel = (source: string | null | undefined): string => {
  if (source === "export") return "Export";
  if (source === "scan") return "Scan";
  return source ? humanize(source) : "—";
};

export type Pill = { label: string; tone: InsuranceTone };

/** The document's status pill — `extracted` splits on whether a person still has to look. */
export const documentStatusPill = (
  status: string,
  review?: Pick<DocumentReview, "needs_review"> | null,
): Pill => {
  switch (status as InsuranceDocumentStatus) {
    case "reading":
      return { label: "Reading…", tone: "info" };
    case "extracted":
      return review?.needs_review
        ? { label: "To review", tone: "warn" }
        : { label: "Ready to confirm", tone: "info" };
    case "unreadable":
      return { label: "Unreadable", tone: "bad" };
    case "confirmed":
      return { label: "Confirmed", tone: "ok" };
    default:
      return { label: humanize(status), tone: "muted" };
  }
};

/** Schedule-check `state` per coverage. */
export const scheduleStatePill = (state: string): Pill & { hint: string } => {
  switch (state) {
    case "terms_not_set":
      return {
        label: "Terms not set",
        tone: "muted",
        hint: "Say whether the insurer lists units, and which — confirm a declarations page or set the terms on the coverage.",
      };
    case "all_owned":
      return {
        label: "All owned",
        tone: "info",
        hint: "Every owned unit is covered — no list needed.",
      };
    case "no_schedule":
      return {
        label: "No schedule",
        tone: "warn",
        hint: "No vehicle list Rooler can rely on yet — upload the schedule and confirm it.",
      };
    case "findings":
      return {
        label: "Findings",
        tone: "bad",
        hint: "Units are missing from the list or sold but still listed — each opens a notice.",
      };
    case "ok":
      return { label: "OK", tone: "ok", hint: "The list matches the fleet." };
    default:
      return { label: humanize(state), tone: "muted", hint: "" };
  }
};

export const matchPill = (match: string): Pill => {
  if (match === "exact") return { label: "Exact", tone: "ok" };
  if (match === "near") return { label: "Near", tone: "warn" };
  if (match === "none") return { label: "No match", tone: "bad" };
  return { label: humanize(match), tone: "muted" };
};

const FLAG_LABEL: Record<string, string> = {
  check_digit_failed: "Check digit fails",
  not_17_characters: "Not 17 characters",
  unit_out_of_fleet: "Unit left the fleet",
  several_units_share_vin: "Several units share it",
  neighbour_already_matched: "Sibling already matched",
  listed_more_than_once: "Listed twice",
  vpic_year_differs: "Year differs (vPIC)",
  vpic_make_differs: "Make differs (vPIC)",
  corrected_by_person: "Corrected",
  typed_by_person: "Typed by hand",
};

export const entryFlagLabel = (flag: string): string => FLAG_LABEL[flag] ?? humanize(flag);

/** Flags that only say what a person did — shown muted, not as a warning. */
export const isInformationalFlag = (flag: string): boolean =>
  flag === "corrected_by_person" || flag === "typed_by_person";

/** A page's `reasons` entry, including the counted ones (`text_shows_{n}_vins`). */
export const pageReasonLabel = (reason: string): string => {
  const shows = /^text_shows_(\d+)_vins$/.exec(reason);
  if (shows) return `the text shows ${shows[1]} VINs`;
  const skipped = /^skipped_(\d+)_lines_without_a_vin$/.exec(reason);
  if (skipped) return `${skipped[1]} lines without a VIN skipped`;
  if (reason === "check_digit") return "check digits fail";
  if (reason === "partly_legible") return "partly legible";
  if (reason === "poor") return "poor scan";
  if (reason === "line_without_vin") return "a line has no VIN";
  return humanize(reason);
};

export const resolutionLabel = (resolution: string | null | undefined): string | null => {
  if (!resolution) return null;
  const known: Record<string, string> = {
    confirm: "Confirmed",
    confirmed: "Confirmed",
    map: "Mapped",
    mapped: "Mapped",
    misread: "Corrected",
    not_in_fleet: "Not in fleet",
    ignore: "Ignored",
    ignored: "Ignored",
    manual: "Typed by hand",
    auto: "Auto-matched",
  };
  return known[resolution] ?? humanize(resolution);
};

export const unitRefLabel = (unit: AppFleetInsuranceSchemasDocumentsUnitRef): string => {
  const kind = unit.kind === "trailer" ? "Trailer" : unit.kind === "truck" ? "Truck" : "Unit";
  return unit.number ? `${kind} ${unit.number}` : (unit.vin ?? kind);
};

const humanize = (value: string): string => {
  const words = value.replace(/_/g, " ").trim();
  return words ? capitalize(words) : "—";
};

// ── The review ────────────────────────────────────────────────────────────

/** Anything that makes the confirm require `vins_confirmed: true` (guide 06 "Confirm"). */
export const reviewHasOpenItems = (review: DocumentReview | null | undefined): boolean => {
  if (!review) return false;
  return (
    review.unconfirmed_vins > 0 ||
    (review.count_mismatch_pages?.length ?? 0) > 0 ||
    Boolean(review.total_mismatch) ||
    (review.low_confidence_pages?.length ?? 0) > 0 ||
    (review.rejected?.length ?? 0) > 0 ||
    (review.skipped_sheets?.length ?? 0) > 0
  );
};

export const formatPageList = (pages: readonly number[] | null | undefined): string =>
  pages && pages.length > 0 ? pages.map((page) => `p. ${page}`).join(", ") : "";

// ── Readers for the untyped parts ─────────────────────────────────────────

type Loose = Record<string, unknown>;

const asObject = (value: unknown): Loose | null =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Loose) : null;
const asString = (value: unknown): string | null =>
  typeof value === "string" && value !== "" ? value : null;
const asNumber = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;
const asNumbers = (value: unknown): number[] =>
  Array.isArray(value) ? value.filter((v): v is number => typeof v === "number") : [];
const asStrings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
/** Money and counts may come as strings or numbers. */
const asText = (value: unknown): string | null =>
  typeof value === "number" && Number.isFinite(value) ? String(value) : asString(value);

export type LastSchedule = {
  uuid: string;
  kind: string | null;
  status: string | null;
  uploaded_at: string | null;
  trusted: boolean;
};

export const readLastSchedule = (value: unknown): LastSchedule | null => {
  const raw = asObject(value);
  const uuid = asString(raw?.uuid);
  if (!raw || !uuid) return null;
  return {
    uuid,
    kind: asString(raw.kind),
    status: asString(raw.status),
    uploaded_at: asString(raw.uploaded_at),
    trusted: raw.trusted === true,
  };
};

export type ListingFrom = {
  uuid: string;
  uploaded_at: string | null;
  endorsements_applied: number;
};

export const readListingFrom = (value: unknown): ListingFrom | null => {
  const raw = asObject(value);
  const uuid = asString(raw?.uuid);
  if (!raw || !uuid) return null;
  return {
    uuid,
    uploaded_at: asString(raw.uploaded_at),
    endorsements_applied: asNumber(raw.endorsements_applied) ?? 0,
  };
};

export type UnconfirmedDocument = {
  uuid: string;
  kind: string | null;
  status: string | null;
  unconfirmed_vins: number;
  count_mismatch_pages: number[];
  low_confidence_pages: number[];
};

export type Unconfirmed = {
  documents: UnconfirmedDocument[];
  unconfirmed_vins: number;
  terms_confirmed: boolean;
};

export const readUnconfirmed = (value: unknown): Unconfirmed => {
  const raw = asObject(value);
  const documents = Array.isArray(raw?.documents) ? raw.documents : [];
  return {
    documents: documents.flatMap((item) => {
      const doc = asObject(item);
      const uuid = asString(doc?.uuid);
      if (!doc || !uuid) return [];
      return [
        {
          uuid,
          kind: asString(doc.kind),
          status: asString(doc.status),
          unconfirmed_vins: asNumber(doc.unconfirmed_vins) ?? 0,
          count_mismatch_pages: asNumbers(doc.count_mismatch_pages),
          low_confidence_pages: asNumbers(doc.low_confidence_pages),
        },
      ];
    }),
    unconfirmed_vins: asNumber(raw?.unconfirmed_vins) ?? 0,
    // Missing means nothing says otherwise.
    terms_confirmed: raw?.terms_confirmed !== false,
  };
};

export type SyncCoverage = {
  coverage_uuid: string | null;
  listed: number;
  missing: number;
  sold_still_listed: number;
  confirmed_adds: number;
  confirmed_removals: number;
  notices_opened: number;
  errors: string[];
};

/** The schedule check that ran after the last write (`sync`), per coverage. */
export const readSync = (value: unknown): SyncCoverage[] => {
  const raw = asObject(value);
  const coverages = Array.isArray(raw?.coverages) ? raw.coverages : [];
  return coverages.flatMap((item) => {
    const row = asObject(item);
    if (!row) return [];
    return [
      {
        coverage_uuid: asString(row.coverage_uuid),
        listed: asNumber(row.listed) ?? 0,
        missing: asNumber(row.missing) ?? 0,
        sold_still_listed: asNumber(row.sold_still_listed) ?? 0,
        confirmed_adds: asNumber(row.confirmed_adds) ?? 0,
        confirmed_removals: asNumber(row.confirmed_removals) ?? 0,
        notices_opened: asNumber(row.notices_opened) ?? 0,
        errors: asStrings(row.errors),
      },
    ];
  });
};

export type ExtractedCoverage = {
  kind: string | null;
  name: string | null;
  symbol: string | null;
  deductible: string | null;
  schedule_type: string | null;
  covers_units: string | null;
  newly_acquired_days: number | null;
  policy_number: string | null;
  insurer_name: string | null;
};

export type ExtractedTerms = {
  insurer_name: string | null;
  policy_number: string | null;
  effective_from: string | null;
  effective_to: string | null;
  coverages: ExtractedCoverage[];
  newly_acquired_clause: string | null;
};

export const readExtractedTerms = (value: unknown): ExtractedTerms => {
  const raw = asObject(value);
  const policy = asObject(raw?.policy);
  const coverages = Array.isArray(raw?.coverages) ? raw.coverages : [];
  return {
    insurer_name: asString(policy?.insurer_name),
    policy_number: asString(policy?.policy_number),
    effective_from: asString(policy?.effective_from),
    effective_to: asString(policy?.effective_to),
    coverages: coverages.flatMap((item) => {
      const row = asObject(item);
      if (!row) return [];
      return [
        {
          kind: asString(row.kind),
          name: asString(row.name),
          symbol: asText(row.symbol),
          deductible: asText(row.deductible),
          schedule_type: asString(row.schedule_type),
          covers_units: asString(row.covers_units),
          newly_acquired_days: asNumber(row.newly_acquired_days),
          policy_number: asString(row.policy_number),
          insurer_name: asString(row.insurer_name),
        },
      ];
    }),
    newly_acquired_clause: asString(raw?.newly_acquired_clause),
  };
};

// ── Reading poll ──────────────────────────────────────────────────────────

/** A scan in `reading` is re-read this often (guide 06: every 5–10 s is plenty). */
export const READING_POLL_MS = 5_000;
/**
 * After this long a read is overdue: the fast poll gives way to a slow one.
 * Not a stop — the backend's sweep (every 15 min, for reads older than 30)
 * ends a stuck read up to ~45 minutes after the upload.
 */
export const READING_POLL_LIMIT_MS = 30 * 60 * 1000;
/** An overdue read is still re-read this often until the sweep ends it. */
export const READING_SLOW_POLL_MS = 60_000;

/** Still worth the fast poll: `reading`, uploaded under 30 minutes ago (or of unknown age). */
export const isReadingFresh = (
  doc: { status: string; uploaded_at?: string | null },
  now: number = Date.now(),
): boolean => {
  if (doc.status !== "reading") return false;
  const uploaded = doc.uploaded_at ? Date.parse(doc.uploaded_at) : Number.NaN;
  if (Number.isNaN(uploaded)) return true;
  return now - uploaded < READING_POLL_LIMIT_MS;
};

/**
 * `refetchInterval` for a list or a detail: every 5 s while a fresh read runs,
 * every 60 s while only overdue reads remain, off once nothing is `reading`.
 */
export const readingPollInterval = (
  docs: ReadonlyArray<{ status: string; uploaded_at?: string | null }> | undefined,
  now: number = Date.now(),
): number | false => {
  if (!docs?.some((doc) => doc.status === "reading")) return false;
  return docs.some((doc) => isReadingFresh(doc, now)) ? READING_POLL_MS : READING_SLOW_POLL_MS;
};

/** The statuses a read ends in. */
const READ_FINISHED_STATUSES: ReadonlySet<string> = new Set(["extracted", "unreadable"]);

/** Each document's status by uuid — the "previous" side of `finishedReads`. */
export const documentStatuses = (
  docs: ReadonlyArray<{ uuid: string; status: string }>,
): Map<string, string> => new Map(docs.map((doc) => [doc.uuid, doc.status]));

/**
 * The documents whose read ended between two snapshots: `reading` before,
 * `extracted` / `unreadable` now. No previous snapshot (the first load) → none.
 */
export const finishedReads = (
  previous: ReadonlyMap<string, string> | null,
  next: ReadonlyArray<{ uuid: string; status: string }>,
): string[] => {
  if (!previous) return [];
  return next
    .filter((doc) => previous.get(doc.uuid) === "reading" && READ_FINISHED_STATUSES.has(doc.status))
    .map((doc) => doc.uuid);
};

// ── Errors ────────────────────────────────────────────────────────────────

const errorDetail = (error: unknown): { status: number | undefined; detail: unknown } | null => {
  if (!isAxiosError(error)) return null;
  const data = error.response?.data as { detail?: unknown } | undefined;
  return { status: error.response?.status, detail: data?.detail };
};

/**
 * The 422 an unreadable export answers — `detail = {message, document_uuid}`:
 * the file is kept, open it for manual entry. `null` for any other error.
 */
export const readKeptDocumentUuid = (error: unknown): string | null => {
  const parsed = errorDetail(error);
  if (!parsed || parsed.status !== 422) return null;
  return asString(asObject(parsed.detail)?.document_uuid);
};

/** The sentence of a kept-document 422, for the toast. */
export const readKeptDocumentMessage = (error: unknown): string | null => {
  const parsed = errorDetail(error);
  if (!parsed || parsed.status !== 422) return null;
  return asString(asObject(parsed.detail)?.message);
};

/** 409 "This document is still being read." — the write waits for the read. */
export const isStillReadingError = (error: unknown): boolean => {
  const parsed = errorDetail(error);
  if (!parsed || parsed.status !== 409) return false;
  const detail = parsed.detail;
  const message = typeof detail === "string" ? detail : asString(asObject(detail)?.message);
  return Boolean(message && /still being read/i.test(message));
};

// ── Links ─────────────────────────────────────────────────────────────────

/** The review page of one document (route owned by the Insurance section). */
export const insuranceDocumentHref = (documentUuid: string): string =>
  `/fleet/insurance/documents/${documentUuid}`;

/** The Documents tab (the review page's back link). */
export const insuranceDocumentsHref = (): string => `/fleet/insurance?tab=documents`;

/** The Notices tab — where the schedule check's findings land. */
export const insuranceNoticesHref = (): string => `/fleet/insurance?tab=notices`;
