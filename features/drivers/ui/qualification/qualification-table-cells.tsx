"use client";

import { SAFETY_TONE_DOT_COLOR } from "@/entities/safety";
import type { DriverQualificationRead, QualificationCell } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import { StatusBadge, TableStatusDot, TruncatedText } from "@/shared/ui";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";

import { driveStatusOf, qualificationTone, safetyBandTone } from "../../lib/qualification";

/*
 * The drivers board's qualification columns, one value each in the app's table
 * look: a status is a `StatusBadge` dot + label, a date plain text, a blank a
 * muted dash. (The driver page's strip keeps the tinted pills of
 * `qualification-cells.tsx`.)
 */

const dash = <span className="text-sm text-muted-foreground">—</span>;

/**
 * CDL / medical card / annual MVR / Clearinghouse status — `StatusBadge`'s
 * dot + label, the label cut with "…" in a narrow column. The server's date
 * line ("Oct 19 · can't drive from tomorrow") is in the app's tooltip.
 */
export function QualificationStatusCell({ cell }: { cell: QualificationCell | null | undefined }) {
  if (!cell) return dash;
  const dot = (
    <TableStatusDot
      color={SAFETY_TONE_DOT_COLOR[qualificationTone(cell.level)]}
      className="shrink-0"
    />
  );
  if (!cell.sub) {
    return (
      <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
        {dot}
        <TruncatedText>{cell.label}</TruncatedText>
      </span>
    );
  }
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
          {dot}
          <span className="truncate">{cell.label}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="max-w-xs">
        {cell.label} · {cell.sub}
      </TooltipContent>
    </Tooltip>
  );
}

/** The date that cell is about — the expiry or the next due date. */
export function QualificationDueCell({ cell }: { cell: QualificationCell | null | undefined }) {
  return cell?.due_on ? <span className="text-sm">{formatDate(cell.due_on)}</span> : dash;
}

/** Can drive / Can’t drive / Blocked tomorrow, the reasons on hover. */
export function CanDriveCell({
  qualification,
}: {
  qualification: DriverQualificationRead | null | undefined;
}) {
  const status = driveStatusOf(qualification);
  if (!status) return dash;
  const badge = <StatusBadge label={status.label} color={SAFETY_TONE_DOT_COLOR[status.tone]} />;
  if (status.reasons.length === 0) return badge;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex">{badge}</span>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="max-w-xs">
        <ul className="flex flex-col gap-0.5">
          {status.reasons.map((reason) => (
            <li key={reason.key}>{reason.label}</li>
          ))}
        </ul>
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * The latest stored safety score (guide 14 §30), its band as the dot's colour.
 * Onboarding rows read "After hire"; no score (or no `inspection:read`) is a dash.
 */
export function SafetyScoreCell({
  qualification,
}: {
  qualification: DriverQualificationRead | null | undefined;
}) {
  if (!qualification) return dash;
  if (qualification.group === "onboarding") {
    return <span className="text-sm text-muted-foreground">After hire</span>;
  }
  const score = qualification.safety_score;
  if (score === null || score === undefined) return dash;
  return (
    <StatusBadge
      label={String(score)}
      color={SAFETY_TONE_DOT_COLOR[safetyBandTone(qualification.safety_band)]}
      className="tabular-nums"
    />
  );
}
