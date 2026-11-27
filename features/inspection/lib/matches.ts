import type {
  AppSafetyInspectionsSchemasInspectionsDriverSummary as DriverSummary,
  AppSafetyInspectionsSchemasMatchingPersonRef as PersonRef,
  MatchCandidateRead,
  ScorePreview,
} from "@/shared/api/generated/models";

import type { MatchStatus } from "../model/matches";
import { capitalize } from "@/shared/lib/format";

/**
 * Pure helpers for the §33 "Needs a person" card
 * (`docs/guides/fleet/01-driver-inspections-matching.md`).
 */

/** A driver's name for the card's buttons and lines, or a neutral fallback when the backend sent none. */
export const driverName = (driver: DriverSummary | null | undefined): string =>
  driver?.full_name?.trim() || "Unnamed driver";

/**
 * Who closed a card — the person who linked or dismissed it; `resolved_by` is
 * null when Rooler resolved it by itself, so a closed card without one reads
 * "by Rooler".
 */
export const resolvedByName = (resolvedBy: PersonRef | null | undefined): string => {
  if (!resolvedBy) return "Rooler";
  return resolvedBy.full_name?.trim() || "a teammate";
};

export const MATCH_KIND_LABEL: Record<string, string> = {
  inspection: "Inspection",
  crash: "Crash",
};

export const matchKindLabel = (kind: string): string => MATCH_KIND_LABEL[kind] ?? "Inspection";

export const MATCH_STATUS_LABEL: Record<MatchStatus, string> = {
  open: "Needs a person",
  asked: "Waiting on the driver",
  resolved: "Linked",
  dismissed: "Dismissed",
};

export const MATCH_STATUS_TEXT_CLASS: Record<MatchStatus, string> = {
  open: "text-accent-orange",
  asked: "text-accent-blue",
  resolved: "text-accent-green",
  dismissed: "text-label-secondary",
};

export const matchStatusLabel = (status: string): string =>
  MATCH_STATUS_LABEL[status as MatchStatus] ?? status;

export const matchStatusTextClass = (status: string): string =>
  MATCH_STATUS_TEXT_CLASS[status as MatchStatus] ?? "text-label-secondary";

const SOURCE_LABEL: Record<string, string> = {
  fmcsa_sync: "the FMCSA sync",
  driver_upload: "a driver upload",
  manual: "an office upload",
};

/** "Found in the FMCSA sync" — where the record came from; null when the source is unknown. */
export const matchSourceText = (source: string | null | undefined): string | null => {
  if (!source) return null;
  const label = SOURCE_LABEL[source];
  if (!label) return `Found by ${source.replaceAll("_", " ")}`;
  return source === "fmcsa_sync" ? `Found in ${label}` : `Came from ${label}`;
};

/** `HH:MM` (24h, as reported) → "11:40 AM". Anything unparseable comes back as-is. */
export const formatReportedTime = (time: string | null | undefined): string | null => {
  if (!time) return null;
  const match = /^(\d{1,2}):(\d{2})/.exec(time);
  if (!match) return time;
  const hours = Number(match[1]);
  if (hours > 23) return time;
  const suffix = hours >= 12 ? "PM" : "AM";
  const twelve = hours % 12 === 0 ? 12 : hours % 12;
  return `${twelve}:${match[2]} ${suffix}`;
};

/** Location and state joined: "Thackerville port of entry, OK". Null when both are empty. */
export const formatMatchPlace = (
  location: string | null | undefined,
  state: string | null | undefined,
): string | null => {
  const parts = [location, state].map((part) => part?.trim()).filter(Boolean);
  return parts.length ? parts.join(", ") : null;
};

/** "0 violations" / "1 violation" / "3 violations"; null for a crash (no count). */
export const formatViolationCount = (count: number | null | undefined): string | null => {
  if (count === null || count === undefined) return null;
  return `${count} ${count === 1 ? "violation" : "violations"}`;
};

/** "Inspection score 92 → 78 · Safety score 88 → 81" — each half only when both ends are known. */
export const formatScorePreview = (preview: ScorePreview | null | undefined): string | null => {
  if (!preview) return null;
  const parts: string[] = [];
  if (isNumber(preview.inspection_score_now) && isNumber(preview.inspection_score_after)) {
    parts.push(
      `Inspection score ${preview.inspection_score_now} → ${preview.inspection_score_after}`,
    );
  }
  if (isNumber(preview.safety_score_now) && isNumber(preview.safety_score_after)) {
    parts.push(`Safety score ${preview.safety_score_now} → ${preview.safety_score_after}`);
  }
  return parts.length ? parts.join(" · ") : null;
};

const isNumber = (value: number | null | undefined): value is number =>
  typeof value === "number" && Number.isFinite(value);

/** The preview for one candidate (`previews[]` is keyed by `driver.uuid`). */
export const previewFor = (
  match: Pick<MatchCandidateRead, "previews">,
  driverUuid: string,
): ScorePreview | undefined =>
  match.previews?.find((preview) => preview.driver.uuid === driverUuid);

/** The candidates with the page's driver (if any) first; everyone else keeps the server's order. */
export const orderCandidates = (
  candidates: readonly DriverSummary[] | undefined,
  driverUuid?: string,
): DriverSummary[] => {
  const list = [...(candidates ?? [])];
  if (!driverUuid) return list;
  const index = list.findIndex((candidate) => candidate.uuid === driverUuid);
  if (index <= 0) return list;
  const [driver] = list.splice(index, 1);
  return [driver!, ...list];
};

/** A crash has one driver seat; an inspection has a co-driver seat too. */
export const hasSecondSeat = (kind: string): boolean => kind !== "crash";

/** The text goes out later — `asked_at` holds the scheduled time when it falls in quiet hours. */
export const isAskScheduled = (askedAt: string | null | undefined, now: Date = new Date()) => {
  if (!askedAt) return false;
  const at = new Date(askedAt);
  return !Number.isNaN(at.getTime()) && at.getTime() > now.getTime();
};

/** Which actions a card offers — the backend's state machine (open → asked → open; resolved / dismissed final). */
export const matchActions = (status: string, candidateCount: number) => {
  const open = status === "open" || status === "asked";
  return {
    canLink: open,
    canDismiss: open,
    /** Only while no question is waiting (409 otherwise), and only someone to ask. */
    canAsk: status === "open" && candidateCount > 0,
    /** Only once someone was asked (409 "Nobody was asked about this yet." otherwise). */
    canRecordAnswer: status === "asked",
  };
};

const humanizeKey = (key: string): string => {
  const words = key.replaceAll(/[_-]+/g, " ").trim();
  return capitalize(words);
};

const readableValue = (value: unknown): string | null => {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : null;
  if (typeof value === "string") return value.trim() || null;
  if (Array.isArray(value)) {
    const items = value.map(readableValue);
    if (items.some((item) => item === null)) return null;
    return items.length ? items.join(", ") : null;
  }
  return null;
};

/**
 * The evidence dict as label/value rows — only its plain values (strings,
 * numbers, booleans, lists of them); nested objects are the backend's
 * internals and are left out. Uuid-ish keys are dropped too.
 */
export const readableEvidence = (
  evidence: Record<string, unknown> | null | undefined,
): { label: string; value: string }[] => {
  if (!evidence) return [];
  return Object.entries(evidence).flatMap(([key, raw]) => {
    if (/(^|_)uuids?$/.test(key) || key === "id") return [];
    const value = readableValue(raw);
    if (value === null) return [];
    return [{ label: humanizeKey(key), value }];
  });
};
