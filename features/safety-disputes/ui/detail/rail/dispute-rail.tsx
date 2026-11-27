"use client";

import { useMemo } from "react";

import { SAFETY_TONE_CLASSES, SafetyRecordRail, SafetyRecordRailCard } from "@/entities/safety";
import type { DisputeDetail } from "@/shared/api/generated/models";
import { DetailSideCard, DetailSideCardRow, ScopedLink, TruncatedText } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconEdit02 } from "@/shared/ui/icons";

import { useDisputeRecordQuery } from "../../../hooks/use-disputes-queries";
import { disputeInfoRows, disputeRecordCard } from "../../../lib/dispute-display";
import { DisputeNextActionCard } from "./dispute-next-action-card";

/**
 * The dispute page's rail (Figma 6258:102903), on every tab: Dispute info,
 * Next action (BAC-502) and the contested record's card (The violation / The
 * inspection / The crash). The last card runs to the bottom.
 */
export function DisputeRail({
  dispute,
  canWrite,
  onEdit,
}: {
  dispute: DisputeDetail;
  /** The viewer may change the dispute (`dataqs:write`): the Next action card's ✎ and Mark done. */
  canWrite: boolean;
  /** Dispute info's pencil: the Edit dialog; null when it can't be edited. */
  onEdit: (() => void) | null;
}) {
  const record = useDisputeRecordQuery(dispute.record);
  // Without `inspection:read`, or when the record can't be read, the card is left out.
  const showRecord = record.canRead && !record.isError;
  return (
    <SafetyRecordRail>
      <SafetyRecordRailCard name="safety-dispute-info">
        <DisputeInfo dispute={dispute} onEdit={onEdit} />
      </SafetyRecordRailCard>
      <SafetyRecordRailCard name="safety-dispute-next-action" grow={!showRecord}>
        <DisputeNextActionCard dispute={dispute} canWrite={canWrite} />
      </SafetyRecordRailCard>
      {showRecord ? (
        <SafetyRecordRailCard name="safety-dispute-record" grow>
          <RecordCard dispute={dispute} record={record} />
        </SafetyRecordRailCard>
      ) : null}
    </SafetyRecordRail>
  );
}

/**
 * Dispute info (6258:102904): name: value rows, Status first (not in the
 * frame, kept: the one word on where the dispute stands); the pencil opens
 * Edit, as the header's button does.
 */
function DisputeInfo({ dispute, onEdit }: { dispute: DisputeDetail; onEdit: (() => void) | null }) {
  const rows = useMemo(() => disputeInfoRows(dispute), [dispute]);
  return (
    <DetailSideCard
      title="Dispute info"
      contentClassName="gap-1.5"
      action={
        onEdit ? (
          <button
            type="button"
            aria-label="Edit the dispute"
            title="Edit the dispute"
            onClick={onEdit}
            className="flex size-6 cursor-pointer items-center justify-center rounded-md text-primary hover:bg-surface-secondary"
          >
            <IconEdit02 className="size-5" aria-hidden />
          </button>
        ) : null
      }
    >
      {rows.map((row) => (
        <DetailSideCardRow
          key={row.label}
          label={row.label}
          // The frame's 172px label column.
          labelClassName="w-[172px]"
          className="items-start"
        >
          <TruncatedText
            lines={2}
            className={row.tone ? SAFETY_TONE_CLASSES[row.tone].text : undefined}
          >
            {row.value}
          </TruncatedText>
        </DetailSideCardRow>
      ))}
    </DetailSideCard>
  );
}

/**
 * The contested record's card (6258:102949): a 16px-radius bordered list, a
 * row per fact — a 12px label over the 14px value (the record's number is its
 * link) over a 12px tertiary line. Rows wait in their shape while the record
 * is read.
 */
function RecordCard({
  dispute,
  record,
}: {
  dispute: DisputeDetail;
  record: ReturnType<typeof useDisputeRecordQuery>;
}) {
  const card = useMemo(
    () => disputeRecordCard(dispute, { inspection: record.inspection, crash: record.crash }),
    [dispute, record.inspection, record.crash],
  );
  const title = card?.title ?? (dispute.record.type === "crash" ? "The crash" : "The violation");

  return (
    <DetailSideCard title={title} divider={false}>
      <ul className="flex flex-col overflow-hidden rounded-2xl border border-line">
        {card
          ? card.rows.map((row) => (
              <li
                key={row.key}
                className="flex min-w-0 flex-col border-b border-line px-3 py-2 last:border-b-0"
              >
                <span className="text-xs/4 font-medium text-label-secondary">{row.label}</span>
                {row.href ? (
                  <ScopedLink
                    href={row.href}
                    className="w-fit max-w-full truncate text-sm/5 font-medium text-primary underline [text-underline-position:from-font] hover:text-primary/80"
                  >
                    {row.value}
                  </ScopedLink>
                ) : (
                  <TruncatedText className="text-sm/5 font-medium text-label">
                    {row.value}
                  </TruncatedText>
                )}
                {row.sub ? (
                  <TruncatedText className="text-xs/4 text-label-tertiary">{row.sub}</TruncatedText>
                ) : null}
              </li>
            ))
          : Array.from({ length: 5 }, (_, i) => (
              <li
                key={i}
                aria-hidden
                className="flex flex-col gap-1.5 border-b border-line px-3 py-2.5 last:border-b-0"
              >
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-3.5 w-32" />
                <Skeleton className="h-3 w-44" />
              </li>
            ))}
      </ul>
    </DetailSideCard>
  );
}

/** The rail while the dispute loads: Dispute info's rows, then the record card's. */
export const DISPUTE_RAIL_SKELETON_ROWS = [10, 2, 5] as const;
