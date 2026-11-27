"use client";

import { useState, type ReactNode } from "react";

import type { AppFleetInsuranceSchemasNoticesNoticeRead as NoticeRead } from "@/shared/api/generated/models";
import { formatDate, formatDateTime } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { InfoGridPanel, type InfoGridItem } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  IconCheckCircle,
  IconClock,
  IconFileSearch01,
  IconInfoCircle,
  IconMail02,
  IconSend01,
  IconSlashCircle01,
  IconTruck01,
  IconXCircle,
} from "@/shared/ui/icons";

import { useAcordFieldsQuery } from "../../hooks/use-notices";
import {
  AGENT_DECISION_LABEL,
  CONFIRMED_BY_LABEL,
  acordRowEntries,
  canCancelNotice,
  canSendNotice,
  canTellInsurer,
  isFoundByDailyCheck,
  noticeActionLabel,
  noticeCaseText,
  toldHowLabel,
} from "../../lib/notices";
import { coverageKindLabel } from "../../model/types";
import { NoticeCancelDialog } from "./notice-cancel-dialog";
import { NoticeDueCell, NoticeStatusBadge, NoticeUnitLink } from "./notice-cells";
import { NoticeSendDialog } from "./notice-send-dialog";
import { NoticeToldDialog } from "./notice-told-dialog";

type Dialog = "send" | "told" | "cancel" | null;

/** Long free text inside an InfoGrid cell — the cell truncates by default. */
const Wrap = ({ children }: { children: ReactNode }) => (
  <span className="block whitespace-normal break-words">{children}</span>
);

/**
 * One unit notice: what it asks the insurer, the coverage, the due day, the
 * trail (sent → told → the agent's answer / confirmation, or the cancel), and
 * the ACORD 129 row as drafted, in the backend's column order.
 */
export function NoticeDetailPanel({
  notice,
  onOpenNotice,
}: {
  notice: NoticeRead;
  /** Opens another notice in the same panel (the paired half of a replacement). */
  onOpenNotice: (noticeUuid: string) => void;
}) {
  const canManage = useCan(PERMISSIONS.FLEET_INSURANCE_MANAGE);
  const [dialog, setDialog] = useState<Dialog>(null);
  const acordFields = useAcordFieldsQuery();
  const acord = acordRowEntries(notice.acord_row, acordFields.data);
  const caseText = noticeCaseText(notice.case, notice.message);
  const foundBySweep = isFoundByDailyCheck(notice);
  const coverageName = notice.coverage.label || coverageKindLabel(notice.coverage.kind);

  const showSend = canManage && canSendNotice(notice.status);
  const showTold = canManage && canTellInsurer(notice.status);
  const showCancel = canManage && canCancelNotice(notice.status);

  const noticeItems: InfoGridItem[] = [
    { label: "Unit", value: <NoticeUnitLink unit={notice.unit} /> },
    { label: "VIN", value: notice.unit.vin },
    { label: "Notice", value: noticeActionLabel(notice.action) },
    { label: "Case", value: caseText ? <Wrap>{caseText}</Wrap> : null },
    notice.action === "remove"
      ? { label: "Left the fleet", value: formatDate(notice.left_on) }
      : { label: "Acquired", value: formatDate(notice.acquired_on) },
    {
      label: "Due",
      value: <NoticeDueCell dueOn={notice.due_on} daysLeft={notice.days_left} inline />,
    },
  ];
  if (notice.replaces_unit) {
    noticeItems.push({ label: "Replaces", value: <NoticeUnitLink unit={notice.replaces_unit} /> });
  }
  if (notice.paired_notice_uuid) {
    const pairedUuid = notice.paired_notice_uuid;
    noticeItems.push({
      label: "Paired notice",
      value: (
        <button
          type="button"
          className="font-semibold text-label underline-offset-2 hover:underline"
          onClick={() => onOpenNotice(pairedUuid)}
        >
          {notice.action === "add" ? "Open the remove notice" : "Open the add notice"}
        </button>
      ),
    });
  }
  noticeItems.push({ label: "Created", value: formatDateTime(notice.created_at) });

  const coverageItems: InfoGridItem[] = [
    { label: "Coverage", value: coverageName },
    { label: "Insurer", value: notice.coverage.insurer },
    { label: "Policy number", value: notice.coverage.policy_number },
  ];

  const trailItems: InfoGridItem[] = [
    {
      label: "Sent",
      value: notice.sent_at
        ? `${formatDateTime(notice.sent_at)}${notice.auto_sent ? " · automatically" : ""}`
        : null,
    },
    {
      label: "Sent to",
      value: notice.sent_to?.length ? <Wrap>{notice.sent_to.join(", ")}</Wrap> : null,
    },
    { label: "Told the insurer", value: notice.told_on ? formatDate(notice.told_on) : null },
    { label: "How", value: notice.told_how ? toldHowLabel(notice.told_how) : null },
    {
      label: "Approve link expires",
      value: notice.agent_link_expires_at ? formatDateTime(notice.agent_link_expires_at) : null,
    },
  ];

  const answerItems: InfoGridItem[] = [];
  if (notice.agent_decision) {
    answerItems.push(
      {
        label: "Agent's answer",
        value: AGENT_DECISION_LABEL[notice.agent_decision] ?? notice.agent_decision,
      },
      { label: "Effective", value: formatDate(notice.agent_effective_on) },
    );
    if (notice.agent_note) {
      answerItems.push({
        label: "Agent's note",
        value: <Wrap>{notice.agent_note}</Wrap>,
        span: "full",
      });
    }
  }
  if (notice.status === "confirmed" || notice.confirmed_by) {
    answerItems.push(
      { label: "Confirmed", value: formatDate(notice.confirmed_on ?? notice.confirmed_at) },
      {
        label: "Confirmed by",
        value: notice.confirmed_by
          ? (CONFIRMED_BY_LABEL[notice.confirmed_by] ?? notice.confirmed_by)
          : null,
      },
    );
  }

  return (
    <div className="flex flex-col gap-4 px-4 pb-4">
      <header className="flex flex-col gap-2 pr-10">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="truncate text-xl/7 font-semibold text-label">
            {noticeActionLabel(notice.action)}
          </h2>
          <NoticeStatusBadge status={notice.status} wide />
        </div>
        <p className="text-sm/5 text-label-secondary">
          <NoticeUnitLink unit={notice.unit} /> · {coverageName} · {notice.coverage.insurer}
        </p>
      </header>

      {notice.message ? (
        <div className="flex flex-col gap-1 rounded-xl border border-line bg-surface-secondary p-3">
          <p className="flex items-start gap-2 text-sm/5 font-medium text-label">
            <IconInfoCircle className="mt-0.5 size-4 shrink-0 text-label-tertiary" aria-hidden />
            <span>{notice.message}</span>
          </p>
          {foundBySweep ? (
            <p className="flex items-center gap-2 pl-6 text-xs/4 font-medium text-label-tertiary">
              <IconFileSearch01 className="size-3.5 shrink-0" aria-hidden />
              Found by the daily fleet check — Rooler inferred it, so it&apos;s never sent
              automatically.
            </p>
          ) : null}
        </div>
      ) : null}

      {showSend || showTold || showCancel ? (
        <div className="flex flex-wrap items-center gap-2">
          {showSend ? (
            <Button className="h-9 rounded-[10px]" onClick={() => setDialog("send")}>
              <IconSend01 className="size-4" aria-hidden />
              Send to the insurer
            </Button>
          ) : null}
          {showTold ? (
            <Button
              variant="outline"
              className="h-9 rounded-[10px]"
              onClick={() => setDialog("told")}
            >
              <IconMail02 className="size-4" aria-hidden />I told the insurer
            </Button>
          ) : null}
          {showCancel ? (
            <Button
              variant="outline"
              className="h-9 rounded-[10px] text-accent-red"
              onClick={() => setDialog("cancel")}
            >
              <IconXCircle className="size-4" aria-hidden />
              Cancel
            </Button>
          ) : null}
        </div>
      ) : null}

      {notice.status === "waiting_for_insurer" ? (
        <p className="text-xs/4 text-label-tertiary">
          Waiting for the insurer. It&apos;s confirmed once a vehicle schedule or endorsement is
          uploaded, or the agent answers the approve link.
        </p>
      ) : null}

      <InfoGridPanel icon={IconTruck01} title="Notice" items={noticeItems} />
      <InfoGridPanel icon={IconCheckCircle} title="Coverage" items={coverageItems} />
      <InfoGridPanel icon={IconClock} title="Sent and told" items={trailItems} />
      {answerItems.length ? (
        <InfoGridPanel icon={IconCheckCircle} title="The insurer's answer" items={answerItems} />
      ) : null}
      {notice.status === "cancelled" ? (
        <InfoGridPanel
          icon={IconSlashCircle01}
          title="Cancelled"
          items={[
            {
              label: "Reason",
              value: notice.cancelled_reason ? <Wrap>{notice.cancelled_reason}</Wrap> : null,
              span: "full",
            },
          ]}
        />
      ) : null}
      <InfoGridPanel
        icon={IconFileSearch01}
        title="ACORD 129 row"
        items={
          acord.length
            ? acord.map((entry) => ({ label: entry.label, value: <Wrap>{entry.value}</Wrap> }))
            : [{ label: "Fields", value: null, span: "full" }]
        }
      />

      {canManage ? (
        <>
          <NoticeSendDialog
            notice={notice}
            open={dialog === "send"}
            onOpenChange={(open) => setDialog(open ? "send" : null)}
          />
          <NoticeToldDialog
            notice={notice}
            open={dialog === "told"}
            onOpenChange={(open) => setDialog(open ? "told" : null)}
          />
          <NoticeCancelDialog
            notice={notice}
            open={dialog === "cancel"}
            onOpenChange={(open) => setDialog(open ? "cancel" : null)}
          />
        </>
      ) : null}
    </div>
  );
}
