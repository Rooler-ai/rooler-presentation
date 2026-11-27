"use client";

import type { DisqualificationRead } from "@/shared/api/generated/models";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { formatDate, formatDateTime } from "@/shared/lib/format";
import { ReportingBoundary, ScopedLink, StatusBadge } from "@/shared/ui";
import {
  KanbanCardDialog,
  KanbanCardDialogField,
  KanbanCardDialogLayout,
  KanbanCardDialogProperty,
  KanbanCardDialogRailSection,
  KanbanCardDialogSection,
  KanbanCardDialogTextBlock,
} from "@/shared/ui/kanban-card-dialog";

import { useDisqualification } from "../hooks/use-license-holds";
import { useLicenseHoldsUrl } from "../hooks/use-license-holds-url";
import {
  CONFIRMED_BY_LABEL,
  DISPATCH_ALERTED_NOTE,
  MOVED_PERIOD_NOTE,
  NO_REINSTATEMENT_NOTE,
  PROOF_LABEL,
  countedTickets,
  disqualificationLengthLine,
  disqualificationRangeLine,
  disqualificationStageColor,
  disqualificationStageLabel,
  disqualificationTableLabel,
  federalMinimumNote,
  periodLine,
  wasMoved,
} from "../lib/license-hold-format";
import { DisqualificationActions } from "./record-actions";
import {
  DriverFileLink,
  FlagLine,
  RecordLoadState,
  TicketLink,
  Value,
  linkClass,
  muted,
} from "./record-parts";

/**
 * One CDL disqualification as a dialog over the list, opened by
 * `?disqualification=<uuid>`: its stage (the backend's, with the handoff's
 * wording), the counted tickets, the state's dates, and the backend's
 * `actions`. Mount it once per page.
 */
export function DisqualificationDialog() {
  const { disqualificationUuid, closeRecord } = useLicenseHoldsUrl();
  const {
    data: disqualification,
    isError,
    error,
    refetch,
  } = useDisqualification(disqualificationUuid);
  const loaded = Boolean(
    disqualificationUuid && disqualification && disqualification.uuid === disqualificationUuid,
  );

  return (
    <KanbanCardDialog
      open={disqualificationUuid !== null}
      onClose={closeRecord}
      title={
        loaded && disqualification
          ? `CDL disqualification · ${disqualification.driver?.name ?? "Driver"}`
          : "CDL disqualification"
      }
      titleAddon={
        loaded && disqualification ? (
          <StatusBadge
            label={disqualificationStageLabel(disqualification, formatDate)}
            color={disqualificationStageColor(disqualification.stage)}
          />
        ) : null
      }
      loaded={loaded}
      size="xl"
    >
      {loaded && disqualification ? (
        <ReportingBoundary name="safety-license-hold-disqualification" variant="compact">
          <DisqualificationBody disqualification={disqualification} />
        </ReportingBoundary>
      ) : disqualificationUuid ? (
        <RecordLoadState
          isError={isError}
          error={error}
          onRetry={() => void refetch()}
          noun="disqualification"
        />
      ) : null}
    </KanbanCardDialog>
  );
}

function DisqualificationBody({ disqualification }: { disqualification: DisqualificationRead }) {
  const period = periodLine(disqualification.from_on, disqualification.to_on, formatDate);
  const originalPeriod = periodLine(
    disqualification.original_from_on,
    disqualification.original_to_on,
    formatDate,
  );
  const tickets = countedTickets(disqualification);
  const range = disqualificationRangeLine(disqualification);
  const federalNote = federalMinimumNote(disqualification);
  const likely = disqualification.stage === "likely";

  return (
    <KanbanCardDialogLayout rail={<DisqualificationRail disqualification={disqualification} />}>
      <KanbanCardDialogTextBlock>
        {disqualification.stage === "needs_proof" ? (
          <FlagLine tone="red">Needs proof of reinstatement</FlagLine>
        ) : disqualification.holds_dispatch ? (
          <FlagLine tone="red">
            {likely ? "Dispatch is held pending review" : "Dispatch is held"}
          </FlagLine>
        ) : null}
        {disqualification.no_reinstatement ? (
          <FlagLine tone="red">{NO_REINSTATEMENT_NOTE}</FlagLine>
        ) : null}
        {likely && disqualification.review_due_at ? (
          <FlagLine tone="orange">
            Review it by {formatDateTime(disqualification.review_due_at)}
          </FlagLine>
        ) : null}
        {disqualification.reheld_at ? (
          <FlagLine tone="red">
            Held again {formatDateTime(disqualification.reheld_at)}
            {disqualification.reheld_reason ? ` — ${disqualification.reheld_reason}` : ""}
          </FlagLine>
        ) : null}
        {disqualification.dispatch_alerted_at ? (
          <FlagLine tone="blue">
            {DISPATCH_ALERTED_NOTE} · {formatDateTime(disqualification.dispatch_alerted_at)}
          </FlagLine>
        ) : null}
        <KanbanCardDialogField label="Stage">
          {disqualificationStageLabel(disqualification, formatDate)}
        </KanbanCardDialogField>
        <KanbanCardDialogField label="Table">
          {disqualificationTableLabel(disqualification.table)}
        </KanbanCardDialogField>
        <KanbanCardDialogField label="Length">
          {disqualificationLengthLine(disqualification)}
        </KanbanCardDialogField>
        {range ? <KanbanCardDialogField label="Range">{range}</KanbanCardDialogField> : null}
        {disqualification.lifetime ? (
          <KanbanCardDialogField label="For life">
            {disqualification.no_reinstatement ? "Yes, with no reinstatement" : "Yes"}
          </KanbanCardDialogField>
        ) : null}
        {federalNote ? (
          <KanbanCardDialogField label="Note">
            <span className="text-label-secondary">{federalNote}</span>
          </KanbanCardDialogField>
        ) : null}
        {period ? <KanbanCardDialogField label="Period">{period}</KanbanCardDialogField> : null}
        {wasMoved(disqualification) ? (
          <KanbanCardDialogField label="Dates moved">
            <span className="text-accent-orange">
              {MOVED_PERIOD_NOTE}
              {originalPeriod ? ` (the state's dates: ${originalPeriod})` : ""}
            </span>
          </KanbanCardDialogField>
        ) : null}
        {disqualification.hold_released_at ? (
          <KanbanCardDialogField label="Hold released">
            <span className="whitespace-pre-wrap">
              {formatDateTime(disqualification.hold_released_at)}
              {disqualification.hold_release_reason
                ? ` — ${disqualification.hold_release_reason}`
                : ""}
            </span>
          </KanbanCardDialogField>
        ) : null}
        {disqualification.cleared_reason ? (
          <KanbanCardDialogField label="Cleared because">
            <span className="whitespace-pre-wrap">{disqualification.cleared_reason}</span>
          </KanbanCardDialogField>
        ) : null}
      </KanbanCardDialogTextBlock>

      <KanbanCardDialogSection title="Counted tickets (one per incident)">
        {tickets.length === 0 ? (
          <p className="text-sm/5 text-label-secondary">No tickets listed.</p>
        ) : (
          <ul className="flex flex-col gap-1.5 text-sm/5">
            {tickets.map((ticket) => (
              <li key={ticket.uuid}>
                <TicketLink citationUuid={ticket.uuid} label={ticket.label} />
              </li>
            ))}
          </ul>
        )}
      </KanbanCardDialogSection>

      <ReportingBoundary name="safety-license-hold-disqualification-actions" variant="compact">
        <DisqualificationActions disqualification={disqualification} />
      </ReportingBoundary>
    </KanbanCardDialogLayout>
  );
}

function DisqualificationRail({ disqualification }: { disqualification: DisqualificationRead }) {
  const { driverPageHref } = useEntityDetailUrlOpeners();
  const driverUuid = disqualification.driver?.uuid;
  return (
    <>
      <KanbanCardDialogRailSection>
        <KanbanCardDialogProperty label="Driver">
          {disqualification.driver ? (
            <ScopedLink
              href={driverPageHref(disqualification.driver.uuid)}
              className={cn("min-w-0 truncate", linkClass)}
            >
              {disqualification.driver.name ?? "Driver"}
            </ScopedLink>
          ) : (
            muted
          )}
        </KanbanCardDialogProperty>
        <KanbanCardDialogProperty label="Flagged">
          <Value>{formatDate(disqualification.flagged_at)}</Value>
        </KanbanCardDialogProperty>
        <KanbanCardDialogProperty label="State">
          <Value>{disqualification.state ?? "—"}</Value>
        </KanbanCardDialogProperty>
        <KanbanCardDialogProperty label="Holds dispatch">
          <Value>{disqualification.holds_dispatch ? "Yes" : "No"}</Value>
        </KanbanCardDialogProperty>
      </KanbanCardDialogRailSection>

      <KanbanCardDialogRailSection>
        <KanbanCardDialogProperty label="Decided" top>
          <Value>
            {disqualification.decided_at
              ? `${formatDateTime(disqualification.decided_at)}${disqualification.decided_by?.name ? ` · ${disqualification.decided_by.name}` : ""}`
              : "Not yet"}
          </Value>
        </KanbanCardDialogProperty>
        {disqualification.confirmed_by ? (
          <KanbanCardDialogProperty label="From">
            <Value>
              {CONFIRMED_BY_LABEL[disqualification.confirmed_by] ?? disqualification.confirmed_by}
            </Value>
          </KanbanCardDialogProperty>
        ) : null}
        {disqualification.evidence_file_uuid ? (
          <KanbanCardDialogProperty label="Document">
            <DriverFileLink
              driverUuid={driverUuid}
              fileUuid={disqualification.evidence_file_uuid}
              label="View"
            />
          </KanbanCardDialogProperty>
        ) : null}
      </KanbanCardDialogRailSection>

      <KanbanCardDialogRailSection grow>
        <KanbanCardDialogProperty label="Reinstated">
          <Value>
            {disqualification.reinstated_on
              ? formatDate(disqualification.reinstated_on)
              : "Not yet"}
          </Value>
        </KanbanCardDialogProperty>
        {disqualification.reinstatement_proof ? (
          <KanbanCardDialogProperty label="Proof">
            <DriverFileLink
              driverUuid={driverUuid}
              fileUuid={disqualification.reinstatement_file_uuid}
              label={
                PROOF_LABEL[disqualification.reinstatement_proof] ??
                disqualification.reinstatement_proof
              }
            />
          </KanbanCardDialogProperty>
        ) : null}
        {disqualification.reinstatement_state ? (
          <KanbanCardDialogProperty label="Proof from">
            <Value>{disqualification.reinstatement_state}</Value>
          </KanbanCardDialogProperty>
        ) : null}
      </KanbanCardDialogRailSection>
    </>
  );
}
