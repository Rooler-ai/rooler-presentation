import type { SafetyTone } from "@/entities/safety";
import type {
  BannerDriver,
  BlockReason,
  DispatchNoticeRead,
  QualificationCellLevel,
  QualificationSummaryRead,
} from "@/shared/api/generated/models";
import type { QueryConfig } from "@/shared/ui/query-filters";

import {
  DRIVERS_GROUPS,
  DRIVERS_GROUP_LABEL,
  DRIVERS_QUALIFICATION_SORTS,
  QUALIFICATION_CELLS,
  QUALIFICATION_LEVEL_TONE,
  type DriverQualification,
  type DriversGroup,
  type DriversQualificationSort,
  type QualificationCellKey,
} from "../model/qualification";

/** The colour role of a cell level; an unknown level (a newer backend) reads neutral. */
export const qualificationTone = (level: QualificationCellLevel | string | undefined): SafetyTone =>
  (level && QUALIFICATION_LEVEL_TONE[level as QualificationCellLevel]) || "neutral";

/** `safety_band` → colour role; null / unknown → neutral. */
export const safetyBandTone = (band: string | null | undefined): SafetyTone =>
  band === "green"
    ? "success"
    : band === "amber"
      ? "warning"
      : band === "red"
        ? "danger"
        : "neutral";

/**
 * What a row says about driving: `blocked` (off driving now), `tomorrow` (a CDL
 * or medical card that expires today — valid all day, blocked from tomorrow) or
 * `null`. Onboarding rows are never "can't drive": hiring isn't finished, and
 * dispatch can't give them a load anyway (the banner leaves them out too).
 */
export type DriveState = { kind: "blocked" | "tomorrow"; reasons: BlockReason[] } | null;

export function driveStateOf(q: DriverQualification | null | undefined): DriveState {
  if (!q || q.group === "onboarding") return null;
  if (!q.can_drive) return { kind: "blocked", reasons: q.block_reasons ?? [] };
  const tomorrow = q.blocks_from_tomorrow ?? [];
  return tomorrow.length > 0 ? { kind: "tomorrow", reasons: tomorrow } : null;
}

/**
 * The board's "Can drive" column: blocked now, blocked from tomorrow, or fine;
 * null for an onboarding row (hiring isn't finished — its Type says so).
 */
export function driveStatusOf(
  q: DriverQualification | null | undefined,
): { label: string; tone: SafetyTone; reasons: BlockReason[] } | null {
  if (!q || q.group === "onboarding") return null;
  const state = driveStateOf(q);
  if (state?.kind === "blocked")
    return { label: "Can’t drive", tone: "danger", reasons: state.reasons };
  if (state?.kind === "tomorrow")
    return { label: "Blocked tomorrow", tone: "warning", reasons: state.reasons };
  return { label: "Can drive", tone: "success", reasons: [] };
}

/** One warning on the driver page (banner + "Warning" dialog, Figma 6982:124847). */
export interface DriverWarning {
  /** `drive` — the drive state; otherwise the qualification cell it is about. */
  key: "drive" | QualificationCellKey;
  /** "Can’t drive", "Blocked tomorrow", "CDL", "Medical card"… */
  title: string;
  /** The line under the title ("Not on file", "Due Nov 24"); null when there is nothing to add. */
  detail: string | null;
  tone: SafetyTone;
}

/** Where a cell level sits in the warnings: red first, then review, then due soon. Others are fine. */
const WARNING_LEVEL_RANK: Partial<Record<QualificationCellLevel, number>> = {
  bad: 0,
  review: 1,
  soon: 2,
};

/**
 * The driver page's warnings, most urgent first: the drive state ("Can’t drive"
 * with its reasons, or "Blocked tomorrow"), then each qualification cell that
 * needs attention — red, then review, then due soon, each group in column
 * order. `ok`, `info` and `neutral` cells are fine and stay out; no warnings →
 * no banner. A red or review cell adds its date line (`sub`): its label alone
 * ("Expired", "Overdue") doesn't say when, while a due-soon label already does
 * ("Due Nov 24", "Expires in 12 days").
 */
export function driverWarningsOf(q: DriverQualification | null | undefined): DriverWarning[] {
  if (!q) return [];
  const warnings: DriverWarning[] = [];

  const state = driveStateOf(q);
  if (state) {
    warnings.push({
      key: "drive",
      title: state.kind === "blocked" ? "Can’t drive" : "Blocked tomorrow",
      detail: state.reasons.map((reason) => reason.label).join(". ") || null,
      tone: state.kind === "blocked" ? "danger" : "warning",
    });
  }

  const cells = QUALIFICATION_CELLS.flatMap(({ key, label }, column) => {
    const cell = q[key];
    const rank = cell ? WARNING_LEVEL_RANK[cell.level as QualificationCellLevel] : undefined;
    if (!cell || rank === undefined) return [];
    const detail = cell.level !== "soon" && cell.sub ? `${cell.label} · ${cell.sub}` : cell.label;
    const warning: DriverWarning = {
      key,
      title: label,
      detail: detail || null,
      tone: qualificationTone(cell.level),
    };
    return [{ rank, column, warning }];
  });
  cells.sort((a, b) => a.rank - b.rank || a.column - b.column);

  return [...warnings, ...cells.map(({ warning }) => warning)];
}

/**
 * A warning whose arrow opens the driver's Documents tab: a missing or expiring
 * CDL / medical card is fixed there. Annual MVR, Clearinghouse and the drive
 * state have no page of their own on the driver — the Compliance board opens an
 * exact item only by its id, which the qualification doesn't carry — so they
 * show without an arrow.
 */
export const warningOpensDocuments = (warning: Pick<DriverWarning, "key">): boolean =>
  warning.key === "cdl" || warning.key === "medical_card";

/** The banner's count: "1 notification", "5 notifications". */
export const warningCountLabel = (count: number): string =>
  `${count} ${count === 1 ? "notification" : "notifications"}`;

/** A row "Tell dispatch" can be offered for — blocked now or from tomorrow. */
export const canTellDispatchAbout = (q: DriverQualification | null | undefined): boolean =>
  driveStateOf(q) !== null;

/** A row as one of the banner's drivers, for the "Tell dispatch" dialog. */
export function bannerDriverOf(
  uuid: string,
  name: string,
  q: DriverQualification | null | undefined,
): BannerDriver {
  return {
    uuid,
    name,
    can_drive: q?.can_drive ?? true,
    reasons: [...(q?.block_reasons ?? []), ...(q?.blocks_from_tomorrow ?? [])],
  };
}

/**
 * The `reason_keys` to send for the ticked drivers: their own reasons, kept to
 * `allowed` (the banner's keys) when given. Sending a reason that belongs only
 * to an unticked driver is a 422 `stale_reason_keys`, so the list is narrowed
 * to who is actually being told about. Order of first appearance, no repeats.
 */
export function reasonKeysFor(
  drivers: readonly BannerDriver[],
  selected: readonly string[],
  allowed?: readonly string[],
): string[] {
  const picked = new Set(selected);
  const allow = allowed && allowed.length > 0 ? new Set(allowed) : null;
  const keys: string[] = [];
  for (const driver of drivers) {
    if (!picked.has(driver.uuid)) continue;
    for (const reason of driver.reasons ?? []) {
      if (allow && !allow.has(reason.key)) continue;
      if (!keys.includes(reason.key)) keys.push(reason.key);
    }
  }
  return keys;
}

/**
 * The banner's most common block reason and how many of its drivers have it —
 * the one short phrase the compact banner shows ("No road test certificate in
 * the file · 170"). The label is only given when every driver with that reason
 * reads it the same way (a dated "CDL expired Mar 8" varies per driver), else null.
 */
export function topBlockReason(
  drivers: readonly BannerDriver[] | undefined,
): { label: string; count: number } | null {
  const byKey = new Map<string, { labels: Set<string>; count: number }>();
  for (const driver of drivers ?? []) {
    const seen = new Set<string>();
    for (const reason of driver.reasons ?? []) {
      if (seen.has(reason.key)) continue;
      seen.add(reason.key);
      const entry = byKey.get(reason.key) ?? { labels: new Set<string>(), count: 0 };
      entry.labels.add(reason.label);
      entry.count += 1;
      byKey.set(reason.key, entry);
    }
  }
  let top: { labels: Set<string>; count: number } | null = null;
  for (const entry of byKey.values()) if (!top || entry.count > top.count) top = entry;
  if (!top || top.labels.size !== 1) return null;
  const [label] = top.labels;
  return label ? { label, count: top.count } : null;
}

/** "A", "A and B", "A, B and C". */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/**
 * The success toast (guide copy): "{sent_to} in dispatch {was/were} told.
 * Neither driver can be assigned a load until fixed." — plus who nobody could
 * be told about (`reached: false`: no dispatcher and no managing team).
 */
export function dispatchNoticeToastMessage(read: DispatchNoticeRead): string {
  const told = read.sent_to.map((u) => u.name?.trim()).filter((n): n is string => Boolean(n));
  const drivers = read.drivers ?? [];
  const parts: string[] = [];

  if (told.length > 0) {
    parts.push(`${joinNames(told)} in dispatch ${told.length === 1 ? "was" : "were"} told.`);
  } else {
    parts.push("Dispatch was told.");
  }

  const reached = drivers.filter((d) => d.reached);
  if (reached.length === 1) {
    parts.push(`${reached[0]!.name} can’t be assigned a load until fixed.`);
  } else if (reached.length === 2) {
    parts.push("Neither driver can be assigned a load until fixed.");
  } else if (reached.length > 2) {
    parts.push("None of these drivers can be assigned a load until fixed.");
  }

  const unreached = drivers.filter((d) => !d.reached).map((d) => d.name);
  if (unreached.length > 0) {
    parts.push(`Nobody could be told about ${joinNames(unreached)}: no dispatcher or team.`);
  }
  return parts.join(" ");
}

/** A count from `filter_counts` (typed as unknown values by the generator). */
export function filterCountOf(
  counts: QualificationSummaryRead["filter_counts"],
  group: DriversGroup,
): number | null {
  const value = counts?.[group];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** The Show select's options, each with its count (null until the summary has loaded). */
export function groupOptions(
  counts: QualificationSummaryRead["filter_counts"],
): { value: DriversGroup; label: string; count: number | null }[] {
  return DRIVERS_GROUPS.map((value) => ({
    value,
    label: DRIVERS_GROUP_LABEL[value],
    count: filterCountOf(counts, value),
  }));
}

/** `?group=` → a known group; anything else falls back to `all`. */
export const parseDriversGroup = (raw: string | null | undefined): DriversGroup =>
  DRIVERS_GROUPS.includes(raw as DriversGroup) ? (raw as DriversGroup) : "all";

/** `?sort=` → a ready order; anything else (none, or a column's `field:dir`) reads as `attention`, the server default. */
export const parseQualificationSort = (raw: string | null | undefined): DriversQualificationSort =>
  DRIVERS_QUALIFICATION_SORTS.includes(raw as DriversQualificationSort)
    ? (raw as DriversQualificationSort)
    : "attention";

/**
 * `query-config?include=qualification` lists `group` as the first quick
 * filter, but it travels as its own query parameter (not inside `filters`), so
 * the generic filter controls must not see it — the board draws its own Show select.
 */
export function withoutGroupField(config: QueryConfig | undefined): QueryConfig | undefined {
  if (!config) return config;
  const strip = (list: string[] | undefined) => list?.filter((path) => path !== "group");
  const filterable = config.filterable
    ? Object.fromEntries(Object.entries(config.filterable).filter(([path]) => path !== "group"))
    : config.filterable;
  return {
    ...config,
    filterable: filterable as QueryConfig["filterable"],
    quick_filters: strip(config.quick_filters),
    order: strip(config.order),
  };
}
