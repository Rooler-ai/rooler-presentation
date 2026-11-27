"use client";

import { SAFETY_TONE_DOT_COLOR } from "@/entities/safety";
import type { ViolationStatus } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { ScopedLink, TableStatusDot, TruncatedText } from "@/shared/ui";

import { violationStatusText } from "../lib/violation-status";

export { BasicDot } from "@/entities/safety";

/** Points as the app's tables show numbers (no mono, no colour). */
export function PointsText({ value, className }: { value: number; className?: string }) {
  return <span className={cn("tabular-nums", className)}>{value}</span>;
}

/** The report number, linking to the inspection's page. */
export function ReportLink({
  inspectionUuid,
  reportNumber,
  className,
}: {
  inspectionUuid: string;
  reportNumber: string | null | undefined;
  className?: string;
}) {
  return (
    <ScopedLink
      href={`/safety/inspection/${inspectionUuid}`}
      onClick={(event) => event.stopPropagation()}
      className={cn(
        "text-primary underline [text-underline-position:from-font] hover:opacity-80",
        className,
      )}
    >
      {reportNumber || "Inspection"}
    </ScopedLink>
  );
}

/**
 * A violation's status as the app's read-only status: a dot in its tone and
 * the line, cut with a tooltip when it runs long.
 */
export function StatusText({
  status,
  today,
  className,
}: {
  status: ViolationStatus;
  today: Date;
  className?: string;
}) {
  const text = violationStatusText(status, today);
  if (!text) return null;
  return (
    <span className={cn("flex min-w-0 items-center gap-2", className)}>
      <TableStatusDot color={SAFETY_TONE_DOT_COLOR[text.tone]} className="shrink-0" />
      <TruncatedText>{text.text}</TruncatedText>
    </span>
  );
}
