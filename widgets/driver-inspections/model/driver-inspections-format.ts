import type {
  DriverInspectionRow,
  LinkLabel,
  MatchCandidateRead,
} from "@/shared/api/generated/models";
import type { SortFieldMap } from "@/shared/ui/data-grid-table/server-sorting";

/**
 * Pure read-outs of the driver Inspections tab (§33,
 * `docs/guides/fleet/01-driver-inspections-matching.md`) — how the backend's
 * plain strings turn into the words and colours the tab shows.
 */

/** The summary cards' tone. Score: 85+ green, 70–84 amber, < 70 red; the rest neutral. */
type SummaryTone = "neutral" | "green" | "amber" | "red";

/**
 * Figure colour per card tone — the same map as the inspection feature's
 * `SUMMARY_TONE_TEXT_CLASS`. Kept here so this pure file doesn't import the
 * feature's public index (which would pull the whole feature, auth included,
 * into its tests). Keep the two in step.
 */
const SUMMARY_TONE_TEXT_CLASS: Record<SummaryTone, string> = {
  neutral: "text-label",
  green: "text-accent-green",
  amber: "text-accent-orange",
  red: "text-accent-red",
};

/** An unknown or missing tone reads as neutral — the backend owns the scale. */
export const summaryToneClass = (tone: string | null | undefined): string =>
  SUMMARY_TONE_TEXT_CLASS[(tone ?? "neutral") as SummaryTone] ?? SUMMARY_TONE_TEXT_CLASS.neutral;

/** `first` = he was driving, `second` = co-driver. */
export const seatLabel = (slot: string | null | undefined): string =>
  slot === "second" ? "Co-driver" : slot === "first" ? "Driver" : "—";

/** "Auto · Truck assignment", "Manual · Jane Doe", "None · No driver present (Level 5)". */
export const linkedByLabel = (linkedBy: LinkLabel | null | undefined): string => {
  if (!linkedBy) return "—";
  const parts = [linkedBy.method, linkedBy.how].map((part) => part?.trim()).filter(Boolean);
  return parts.length ? parts.join(" · ") : "—";
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * A calendar date (`YYYY-MM-DD`) as "Jun 18, 2026". Read as a plain date, not
 * an instant — `new Date("2026-06-18")` is UTC midnight and shows the day
 * before anywhere west of Greenwich.
 */
export const formatCalendarDate = (value: string | null | undefined): string => {
  const match = value ? /^(\d{4})-(\d{2})-(\d{2})/.exec(value) : null;
  if (!match) return value || "—";
  const [, year, month, day] = match;
  const name = MONTHS[Number(month) - 1];
  return name ? `${name} ${Number(day)}, ${year}` : value || "—";
};

/** "I-10 E near Beaumont · TX", falling back to "Beaumont, TX" / the state alone. */
export const inspectionPlaceLabel = (
  row: Pick<DriverInspectionRow, "location" | "city" | "state">,
): string => {
  const town = [row.city, row.state].filter(Boolean).join(", ");
  if (row.location) return row.state ? `${row.location} · ${row.state}` : row.location;
  return town || "—";
};

/** "1 violation", "2 violations · 1 OOS", "Clean". */
export const violationsLabel = (
  row: Pick<DriverInspectionRow, "violation_count" | "violations" | "out_of_service" | "result">,
): string => {
  const count = row.violation_count ?? row.violations?.length ?? 0;
  if (count === 0) return "Clean";
  const oos = (row.violations ?? []).filter((violation) => violation.out_of_service).length;
  const base = `${count} ${count === 1 ? "violation" : "violations"}`;
  if (oos > 0) return `${base} · ${oos} OOS`;
  return row.out_of_service ? `${base} · OOS` : base;
};

/** Points to one decimal at most: 15 → "15", 7.5 → "7.5", none → "0". */
export const formatPoints = (points: number | null | undefined): string => {
  if (points == null || !Number.isFinite(points)) return "0";
  return Number.isInteger(points) ? String(points) : points.toFixed(1).replace(/\.0$/, "");
};

/**
 * The page's driver as the "Needs a person" cards name him — the heading asks
 * "Was Carlos driving?". `null` when no card lists him by name.
 */
export const driverFirstNameFromMatches = (
  matches: readonly MatchCandidateRead[],
  driverUuid: string,
): string | null => {
  for (const match of matches) {
    const fromCandidates = match.candidates?.find((c) => c.uuid === driverUuid)?.full_name;
    const fromPreviews = match.previews?.find((p) => p.driver?.uuid === driverUuid)?.driver
      ?.full_name;
    const fullName = (fromCandidates ?? fromPreviews)?.trim();
    if (fullName) return fullName.split(/\s+/)[0] ?? null;
  }
  return null;
};

/**
 * Table column id → querykit sort field (the `Inspection` allowlist; gated by
 * `query-config.sortable`). Location isn't here: its cell reads location-first
 * ("I-10 E near Beaumont · TX"), so a server sort by `state` would look unsorted.
 */
export const DRIVER_INSPECTIONS_SORT_FIELDS: SortFieldMap = {
  date: "inspection_date",
  report: "report_number",
  level: "inspection_level",
};

export const DRIVER_INSPECTIONS_EMPTY_TEXT = "No roadside inspections in the last 24 months.";
