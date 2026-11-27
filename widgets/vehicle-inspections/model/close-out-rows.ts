import type { OpenCloseOutRead, OpenOutOfServiceRead } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";

const plural = (count: number, one: string, many: string = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

/** Signed already — what is left for the state return (the row carries no state code). */
const SIGNED_LINE: Record<string, string> = {
  signed: "Signed",
  to_send: "Signed — send it to the state",
  awaiting_policy: "Signed — say whether the state wants it back",
};

/**
 * The deadline line of an open close-out still to sign (`needs_repair`,
 * `ready_to_sign`): "Sign by Oct 28 · 9 days left", "Sign by Oct 28 · due
 * today", or "Overdue by 3 days" once `certify_by` passed (`days_left` goes
 * negative then). A signed one (`signed`, `to_send`, `awaiting_policy`) keeps
 * `certify_by` but has no deadline any more — it says what is left instead.
 */
export const closeOutDeadlineLine = (row: OpenCloseOutRead): string | null => {
  if (row.state !== "needs_repair" && row.state !== "ready_to_sign") {
    return SIGNED_LINE[row.state] ?? null;
  }
  const daysLeft = row.days_left;
  if (row.overdue) {
    return daysLeft != null && daysLeft < 0
      ? `Overdue by ${plural(Math.abs(daysLeft), "day")}`
      : "Overdue";
  }
  if (!row.certify_by) return null;
  const signBy = `Sign by ${formatDate(row.certify_by)}`;
  if (daysLeft == null) return signBy;
  return `${signBy} · ${daysLeft <= 0 ? "due today" : `${plural(daysLeft, "day")} left`}`;
};

/** "1 of 2 defects still open"; "All 2 defects repaired" once none is. */
export const closeOutDefectsLine = (row: OpenCloseOutRead): string | null => {
  const total = row.total_violations ?? 0;
  if (total === 0) return null;
  const open = row.open_violations ?? 0;
  if (open === 0) return total === 1 ? "The defect is repaired" : `All ${total} defects repaired`;
  return `${open} of ${plural(total, "defect")} still open`;
};

/** `"air_brakes"` → `"air brakes"` — the backend's `DefectComponent` values, read out. */
const componentLabel = (component: string) => component.replaceAll("_", " ");

/** "Out of service for brakes, tires" — or plain "Out of service" without components. */
export const outOfServiceTitle = (row: OpenOutOfServiceRead): string => {
  const components = (row.components ?? []).map(componentLabel);
  return components.length ? `Out of service for ${components.join(", ")}` : "Out of service";
};

/** "393.48(a), 396.3(a)(1) · since Oct 13". */
export const outOfServiceMeta = (row: OpenOutOfServiceRead): string =>
  [(row.codes ?? []).join(", "), `since ${formatDate(row.since)}`].filter(Boolean).join(" · ");
