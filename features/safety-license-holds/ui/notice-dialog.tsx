"use client";

import type { ConvictionNoticeRead } from "@/shared/api/generated/models";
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

import { useConvictionNotice } from "../hooks/use-license-holds";
import { useLicenseHoldsUrl } from "../hooks/use-license-holds-url";
import {
  DISPATCH_ALERTED_NOTE,
  LICENSE_ACTION_LABEL,
  PROOF_LABEL,
  RECEIVED_ON_SOURCE_LABEL,
  contentRows,
  noticeState,
  noticeTitle,
  periodLine,
} from "../lib/license-hold-format";
import { NoticeActions } from "./record-actions";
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
 * One conviction notice or license action as a dialog over the list, opened by
 * `?notice=<uuid>`. What the notice says and its flags on the left, its facts
 * on the right, the backend's `actions` under them. Mount it once per page.
 */
export function NoticeDialog() {
  const { noticeUuid, closeRecord } = useLicenseHoldsUrl();
  const { data: notice, isError, error, refetch } = useConvictionNotice(noticeUuid);
  const loaded = Boolean(noticeUuid && notice && notice.uuid === noticeUuid);
  const state = loaded && notice ? noticeState(notice, formatDate) : null;

  return (
    <KanbanCardDialog
      open={noticeUuid !== null}
      onClose={closeRecord}
      title={loaded && notice ? noticeTitle(notice) : "Notice"}
      titleAddon={state ? <StatusBadge label={state.label} color={state.color} /> : null}
      loaded={loaded}
      size="xl"
    >
      {loaded && notice ? (
        <ReportingBoundary name="safety-license-hold-notice" variant="compact">
          <NoticeBody notice={notice} />
        </ReportingBoundary>
      ) : noticeUuid ? (
        <RecordLoadState
          isError={isError}
          error={error}
          onRetry={() => void refetch()}
          noun="notice"
        />
      ) : null}
    </KanbanCardDialog>
  );
}

function NoticeBody({ notice }: { notice: ConvictionNoticeRead }) {
  const rows = contentRows(notice.contents);
  const period = periodLine(notice.license_action_from, notice.license_action_to, formatDate);
  return (
    <KanbanCardDialogLayout rail={<NoticeRail notice={notice} />}>
      <KanbanCardDialogTextBlock>
        {notice.needs_proof ? <FlagLine tone="red">Needs proof of reinstatement</FlagLine> : null}
        {notice.holds_dispatch && !notice.needs_proof ? (
          <FlagLine tone="red">Dispatch is held until the license is valid again</FlagLine>
        ) : null}
        {notice.late ? (
          <FlagLine tone="orange">
            {notice.signed_at ? "Signed after the due date" : "Not signed, past the due date"}
          </FlagLine>
        ) : null}
        {notice.reheld_at ? (
          <FlagLine tone="red">
            Held again {formatDateTime(notice.reheld_at)}
            {notice.reheld_reason ? ` — ${notice.reheld_reason}` : ""}
          </FlagLine>
        ) : null}
        {notice.dispatch_alerted_at ? (
          <FlagLine tone="blue">
            {DISPATCH_ALERTED_NOTE} · {formatDateTime(notice.dispatch_alerted_at)}
          </FlagLine>
        ) : null}
        <KanbanCardDialogField label="What">{noticeTitle(notice)}</KanbanCardDialogField>
        {notice.kind === "license_action" && notice.license_action ? (
          <KanbanCardDialogField label="License">
            {LICENSE_ACTION_LABEL[notice.license_action] ?? notice.license_action}
            {notice.license_action_state ? ` by ${notice.license_action_state}` : ""}
            {period ? ` · ${period}` : ""}
          </KanbanCardDialogField>
        ) : null}
        {notice.driver_statement ? (
          <KanbanCardDialogField label="Driver's statement">
            <span className="whitespace-pre-wrap">{notice.driver_statement}</span>
          </KanbanCardDialogField>
        ) : null}
      </KanbanCardDialogTextBlock>

      <KanbanCardDialogSection title="What the notice says">
        {rows.length === 0 ? (
          <p className="text-sm/5 text-label-secondary">Nothing recorded.</p>
        ) : (
          <dl className="flex flex-col divide-y divide-line text-sm/5">
            {rows.map((row) => (
              <div
                key={row.label}
                className="flex items-start justify-between gap-4 py-2 first:pt-0 last:pb-0"
              >
                <dt className="shrink-0 text-label-secondary">{row.label}</dt>
                <dd className="min-w-0 text-right font-medium break-words text-label">
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </KanbanCardDialogSection>

      <ReportingBoundary name="safety-license-hold-notice-actions" variant="compact">
        <NoticeActions notice={notice} />
      </ReportingBoundary>
    </KanbanCardDialogLayout>
  );
}

function NoticeRail({ notice }: { notice: ConvictionNoticeRead }) {
  const { driverPageHref } = useEntityDetailUrlOpeners();
  const driverUuid = notice.driver?.uuid;
  return (
    <>
      <KanbanCardDialogRailSection>
        <KanbanCardDialogProperty label="Driver">
          {notice.driver ? (
            <ScopedLink
              href={driverPageHref(notice.driver.uuid)}
              className={cn("min-w-0 truncate", linkClass)}
            >
              {notice.driver.name ?? "Driver"}
            </ScopedLink>
          ) : (
            muted
          )}
        </KanbanCardDialogProperty>
        {notice.citation_uuid ? (
          <KanbanCardDialogProperty label="Ticket">
            <TicketLink citationUuid={notice.citation_uuid} label="Open the ticket" />
          </KanbanCardDialogProperty>
        ) : null}
        <KanbanCardDialogProperty
          label={
            notice.kind === "conviction"
              ? "Convicted"
              : notice.received_on_source === "state_notice"
                ? "Notice dated"
                : "Told on"
          }
        >
          <Value>{formatDate(notice.event_on)}</Value>
        </KanbanCardDialogProperty>
        {notice.received_on_source ? (
          <KanbanCardDialogProperty label="Date is" top>
            <Value>
              {RECEIVED_ON_SOURCE_LABEL[notice.received_on_source] ?? notice.received_on_source}
            </Value>
          </KanbanCardDialogProperty>
        ) : null}
        <KanbanCardDialogProperty label="Due">
          <span className={cn("tabular-nums", notice.late && "text-accent-red")}>
            {formatDate(notice.due_on)}
          </span>
        </KanbanCardDialogProperty>
        <KanbanCardDialogProperty label="Holds dispatch">
          <Value>{notice.holds_dispatch ? "Yes" : "No"}</Value>
        </KanbanCardDialogProperty>
      </KanbanCardDialogRailSection>

      <KanbanCardDialogRailSection>
        <KanbanCardDialogProperty label="Signed">
          <Value>
            {notice.signed_at
              ? `${formatDateTime(notice.signed_at)}${notice.signed_name ? ` · ${notice.signed_name}` : ""}`
              : "Not yet"}
          </Value>
        </KanbanCardDialogProperty>
        <KanbanCardDialogProperty label="Signed notice">
          <DriverFileLink driverUuid={driverUuid} fileUuid={notice.signed_file_uuid} label="View" />
        </KanbanCardDialogProperty>
        {notice.recorded_by_safety ? (
          <KanbanCardDialogProperty label="Entered by">
            <Value>Safety</Value>
          </KanbanCardDialogProperty>
        ) : null}
        {notice.out_of_state ? (
          <KanbanCardDialogProperty label="Home state told" top>
            <Value>
              {notice.home_state_told === null || notice.home_state_told === undefined
                ? "Not answered"
                : notice.home_state_told
                  ? `Yes${notice.home_state_told_on ? `, ${formatDate(notice.home_state_told_on)}` : ""}`
                  : "No"}
            </Value>
          </KanbanCardDialogProperty>
        ) : null}
        {notice.evidence_file_uuid ? (
          <KanbanCardDialogProperty label="State's letter">
            <DriverFileLink
              driverUuid={driverUuid}
              fileUuid={notice.evidence_file_uuid}
              label="View"
            />
          </KanbanCardDialogProperty>
        ) : null}
      </KanbanCardDialogRailSection>

      {notice.kind === "license_action" ? (
        <KanbanCardDialogRailSection grow>
          <KanbanCardDialogProperty label="Reinstated">
            <Value>{notice.reinstated_on ? formatDate(notice.reinstated_on) : "Not yet"}</Value>
          </KanbanCardDialogProperty>
          {notice.reinstatement_proof ? (
            <KanbanCardDialogProperty label="Proof">
              <DriverFileLink
                driverUuid={driverUuid}
                fileUuid={notice.reinstatement_file_uuid}
                label={PROOF_LABEL[notice.reinstatement_proof] ?? notice.reinstatement_proof}
              />
            </KanbanCardDialogProperty>
          ) : null}
          {notice.reinstatement_state ? (
            <KanbanCardDialogProperty label="Proof from">
              <Value>{notice.reinstatement_state}</Value>
            </KanbanCardDialogProperty>
          ) : null}
        </KanbanCardDialogRailSection>
      ) : null}
    </>
  );
}
