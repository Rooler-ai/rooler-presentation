import type { OpenCloseOutRead } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";

const plural = (count: number, one: string, many: string = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

/**
 * The open close-outs a repair can still help with — defects not yet fixed
 * (`needs_repair`, at least one open violation) — the most pressing first:
 * overdue, then the nearest signing deadline, then the oldest inspection.
 * A close-out that is only waiting for the signature is left out.
 */
export const repairsDueCloseOuts = (rows: readonly OpenCloseOutRead[]): OpenCloseOutRead[] =>
  rows
    .filter((row) => row.state === "needs_repair" && (row.open_violations ?? 0) > 0)
    .sort((a, b) => {
      if (Boolean(a.overdue) !== Boolean(b.overdue)) return a.overdue ? -1 : 1;
      const byDeadline = (a.certify_by ?? "9999").localeCompare(b.certify_by ?? "9999");
      if (byDeadline !== 0) return byDeadline;
      return a.inspection_date.localeCompare(b.inspection_date);
    });

/**
 * The notice's sentence (Figma 6559:143861): "The Jan 26, 2026 roadside
 * inspection found 2 defects. 1 is fixed. Fix the 1 remaining defect and sign
 * the report by Feb 10, 2026." Past the deadline the last clause says so.
 */
export const closeOutNoticeLine = (row: OpenCloseOutRead): string => {
  const open = row.open_violations ?? 0;
  const total = Math.max(row.total_violations ?? 0, open);
  const fixed = total - open;
  const found = `The ${formatDate(row.inspection_date)} roadside inspection found ${plural(total, "defect")}.`;
  const fixedLine = `${fixed} ${fixed === 1 ? "is" : "are"} fixed.`;
  const fix = `Fix the ${open} remaining ${open === 1 ? "defect" : "defects"}`;
  const deadline = row.certify_by ? formatDate(row.certify_by) : null;
  const sign = row.overdue
    ? deadline
      ? `and sign the report; the ${deadline} deadline has passed.`
      : "and sign the report; the deadline has passed."
    : deadline
      ? `and sign the report by ${deadline}.`
      : "and sign the report.";
  return `${found} ${fixedLine} ${fix} ${sign}`;
};

/** "2 more inspections also need repairs" under the sentence; nothing for none. */
export const closeOutNoticeOthersLine = (count: number): string | null => {
  if (count <= 0) return null;
  return count === 1
    ? "1 more inspection also needs repairs"
    : `${count} more inspections also need repairs`;
};
