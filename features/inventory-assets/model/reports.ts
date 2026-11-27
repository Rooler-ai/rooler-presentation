/*
 * Drivers' lost / damaged reports (`GET /fleet/inventory-assets/reports`,
 * FRONTEND-300): a driver says from the app that a piece they hold is gone or
 * broken; nothing on the asset changes until the office deals with it.
 * Resolving a report changes nothing on the asset either — the office first
 * records what happened with the asset's own actions (Return as lost; Return
 * as damaged, then In repair), and Resolve with a note is the last step.
 */
import type {
  InventoryAssetRead,
  InventoryAssetReportResolve,
  ReportAsset,
} from "@/shared/api/generated/models";

import type { InventoryStatusPresentation } from "./status";
import { capitalize } from "@/shared/lib/format";

export const REPORT_KINDS = ["lost", "damaged"] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];

export const REPORT_STATUSES = ["open", "resolved"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

/** "something_new" → "Something new": a value this build doesn't know still reads. */
const humanize = (value: string): string => {
  const words = value.replace(/[_-]+/g, " ").trim();
  return words ? capitalize(words) : "—";
};

const KIND_LABELS: Record<ReportKind, string> = { lost: "Lost", damaged: "Damaged" };

export const reportKindLabel = (kind: string): string =>
  (KIND_LABELS as Record<string, string>)[kind] ?? humanize(kind);

const STATUS_PRESENTATION: Record<ReportStatus, InventoryStatusPresentation> = {
  open: { label: "Open", color: "var(--accent-orange)" },
  resolved: { label: "Resolved", color: "var(--accent-green)" },
};

/** A report's status pill: its label and its colour (a design token, never a hex). */
export const reportStatusPresentation = (status: string): InventoryStatusPresentation =>
  (STATUS_PRESENTATION as Record<string, InventoryStatusPresentation>)[status] ?? {
    label: humanize(status),
    color: "var(--label-tertiary)",
  };

/** The toolbar's status picker: Open (the default — the ones to check), Resolved, All. */
export const REPORT_STATUS_FILTERS = [
  { value: "open", label: "Open" },
  { value: "resolved", label: "Resolved" },
  { value: "all", label: "All" },
] as const;
export type ReportStatusFilter = (typeof REPORT_STATUS_FILTERS)[number]["value"];
export const DEFAULT_REPORT_STATUS_FILTER: ReportStatusFilter = "open";

/** The list's `filters` for the picker's value; undefined for All. */
export const reportStatusFilterJson = (value: ReportStatusFilter): string | undefined =>
  value === "all" ? undefined : JSON.stringify({ status: { $eq: value } });

/** The Reports tab's count: the open ones (`filters={"status":{"$eq":"open"}}`). */
export const OPEN_REPORTS_FILTER = reportStatusFilterJson("open")!;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The asset's page (`/fleet/inventory/[assetTypeUuid]/[assetUuid]`, app-relative
 * — the caller scopes it). The report's `asset.asset_type` is a bare string in
 * the spec; the link is built only when it reads as the type's uuid, otherwise
 * the item shows without one rather than a broken path.
 */
export const reportAssetHref = (asset: ReportAsset): string | null =>
  UUID_RE.test(asset.asset_type) && UUID_RE.test(asset.uuid)
    ? `/fleet/inventory/${asset.asset_type}/${asset.uuid}`
    : null;

/** `POST …/reports/{uuid}/resolve` body: the note, trimmed. */
export const buildResolveBody = (note: string): InventoryAssetReportResolve => ({
  resolution_note: note.trim(),
});

/**
 * What the office records on the asset before resolving:
 * - `return_lost` — Return with Lost (`/return`, `lost: true`) — retires it;
 * - `return_damaged` — Return in a damaged state (`/return`, `condition_in: "damaged"`);
 * - `set_in_repair` — Set status to In repair (`/status`, `in_repair`).
 */
export type ReportFollowUpAction = "return_lost" | "return_damaged" | "set_in_repair";

/**
 * - `done` — the asset already shows it;
 * - `available` — the asset is in a state the action takes;
 * - `blocked` — it can't be run now (`reason` says why);
 * - `unknown` — the asset couldn't be read.
 */
export type ReportFollowUpState = "done" | "available" | "blocked" | "unknown";

export interface ReportFollowUpStep {
  action: ReportFollowUpAction;
  label: string;
  state: ReportFollowUpState;
  /** A line under the step: what the asset shows, or why the action is off. */
  reason?: string;
}

const LABELS: Record<ReportFollowUpAction, string> = {
  return_lost: "Return as lost",
  return_damaged: "Return as damaged",
  set_in_repair: "Set to In repair",
};

const step = (
  action: ReportFollowUpAction,
  state: ReportFollowUpState,
  reason?: string,
): ReportFollowUpStep => ({ action, label: LABELS[action], state, ...(reason ? { reason } : {}) });

/**
 * The steps a report needs, read off the asset as it is now (the backend's
 * state machine: only an asset out on a unit can come back — 409 otherwise;
 * a status is set by hand only off a unit). `asset = null` (not loaded, or
 * not readable) leaves every step `unknown` — the office can still resolve.
 */
export const reportFollowUpSteps = (
  kind: string,
  asset: Pick<InventoryAssetRead, "status" | "last_assignment"> | null,
): ReportFollowUpStep[] => {
  if (kind === "lost") {
    if (!asset) return [step("return_lost", "unknown")];
    if (asset.status === "retired") {
      return [
        step(
          "return_lost",
          "done",
          asset.last_assignment?.outcome === "lost" ? "Marked as lost" : "Already retired",
        ),
      ];
    }
    if (asset.status === "in_use") return [step("return_lost", "available")];
    return [step("return_lost", "blocked", "It is no longer out on a unit")];
  }
  if (kind === "damaged") {
    if (!asset) return [step("return_damaged", "unknown"), step("set_in_repair", "unknown")];
    if (asset.status === "in_use") {
      return [
        step("return_damaged", "available"),
        step("set_in_repair", "blocked", "Return it first"),
      ];
    }
    // Back off the unit: the read doesn't say in what condition, so "already back", not "done as damaged".
    const back = step("return_damaged", "done", "Already off the unit");
    if (asset.status === "in_repair") return [back, step("set_in_repair", "done", "In repair")];
    return [back, step("set_in_repair", "available")];
  }
  return [];
};
