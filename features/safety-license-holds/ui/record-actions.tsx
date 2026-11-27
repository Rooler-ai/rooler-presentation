"use client";

import { useState } from "react";

import type { ConvictionNoticeRead, DisqualificationRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";

import {
  DISQUALIFICATION_ACTION_KEYS,
  NOTICE_ACTION_KEYS,
  recordButtons,
  type DisqualificationActionKey,
  type NoticeActionKey,
} from "../lib/license-hold-format";
import { ClearDisqualificationDialog } from "./forms/clear-disqualification-dialog";
import { ConfirmDisqualificationDialog } from "./forms/disqualification-decision-dialog";
import { PaperNoticeDialog } from "./forms/paper-notice-dialog";
import { ReinstatedDialog } from "./forms/reinstated-dialog";
import { ReleaseHoldDialog } from "./forms/release-hold-dialog";

/**
 * The steps a record offers and their forms — one place for the record
 * dialogs' action bar and the lists' "Next step" button. The steps are the
 * backend's `actions[]` (`recordButtons`), each behind its endpoint's
 * permission too.
 */

export type RecordButton<K extends string> = { key: K; label: string };

/** What the signed-in user may record: a paper notice needs `citation:manage`, the rest `cdl_disqualification:record`. */
export function useRecordPermissions() {
  return {
    canManage: useCan(PERMISSIONS.CITATION_MANAGE),
    canRecord: useCan(PERMISSIONS.CDL_DISQUALIFICATION_RECORD),
  };
}

export type RecordPermissions = ReturnType<typeof useRecordPermissions>;

export const noticeButtons = (
  notice: Pick<ConvictionNoticeRead, "actions">,
  { canManage, canRecord }: RecordPermissions,
): RecordButton<NoticeActionKey>[] => {
  const allowed: Record<NoticeActionKey, boolean> = {
    record_paper: canManage,
    reinstated: canRecord,
  };
  return recordButtons(notice.actions, NOTICE_ACTION_KEYS).filter((button) => allowed[button.key]);
};

export const disqualificationButtons = (
  disqualification: Pick<DisqualificationRead, "actions">,
  { canRecord }: RecordPermissions,
): RecordButton<DisqualificationActionKey>[] =>
  canRecord ? recordButtons(disqualification.actions, DISQUALIFICATION_ACTION_KEYS) : [];

const labelOf = <K extends string>(buttons: RecordButton<K>[], key: K) =>
  buttons.find((button) => button.key === key)?.label ?? "";

/** The forms behind a notice's steps; `open` names the one showing. */
export function NoticeActionForms({
  notice,
  buttons,
  open,
  onClose,
}: {
  notice: ConvictionNoticeRead;
  buttons: RecordButton<NoticeActionKey>[];
  open: NoticeActionKey | null;
  onClose: () => void;
}) {
  const driverUuid = notice.driver?.uuid ?? "";
  const close = (next: boolean) => {
    if (!next) onClose();
  };
  return (
    <>
      {labelOf(buttons, "record_paper") ? (
        <PaperNoticeDialog
          noticeUuid={notice.uuid}
          driverUuid={driverUuid}
          outOfState={Boolean(notice.out_of_state)}
          title={labelOf(buttons, "record_paper")}
          open={open === "record_paper"}
          onOpenChange={close}
        />
      ) : null}
      {labelOf(buttons, "reinstated") ? (
        <ReinstatedDialog
          target={{
            kind: "notice",
            uuid: notice.uuid,
            driverUuid,
            actedState: notice.license_action_state ?? null,
          }}
          title={labelOf(buttons, "reinstated")}
          open={open === "reinstated"}
          onOpenChange={close}
        />
      ) : null}
    </>
  );
}

/** The forms behind a disqualification's steps; `open` names the one showing. */
export function DisqualificationActionForms({
  disqualification,
  buttons,
  open,
  onClose,
}: {
  disqualification: DisqualificationRead;
  buttons: RecordButton<DisqualificationActionKey>[];
  open: DisqualificationActionKey | null;
  onClose: () => void;
}) {
  const close = (next: boolean) => {
    if (!next) onClose();
  };
  return (
    <>
      {labelOf(buttons, "confirm") ? (
        <ConfirmDisqualificationDialog
          disqualification={disqualification}
          title={labelOf(buttons, "confirm")}
          open={open === "confirm"}
          onOpenChange={close}
        />
      ) : null}
      {labelOf(buttons, "clear") ? (
        <ClearDisqualificationDialog
          disqualificationUuid={disqualification.uuid}
          title={labelOf(buttons, "clear")}
          open={open === "clear"}
          onOpenChange={close}
        />
      ) : null}
      {labelOf(buttons, "release_hold") ? (
        <ReleaseHoldDialog
          disqualificationUuid={disqualification.uuid}
          title={labelOf(buttons, "release_hold")}
          open={open === "release_hold"}
          onOpenChange={close}
        />
      ) : null}
      {labelOf(buttons, "reinstated") ? (
        <ReinstatedDialog
          target={{
            kind: "disqualification",
            uuid: disqualification.uuid,
            driverUuid: disqualification.driver?.uuid ?? "",
            toOn: disqualification.to_on ?? null,
            actedState: disqualification.state ?? null,
            lifetime: Boolean(disqualification.lifetime),
          }}
          title={labelOf(buttons, "reinstated")}
          open={open === "reinstated"}
          onOpenChange={close}
        />
      ) : null}
    </>
  );
}

/** The record dialog's action bar: every step as a button, the first one primary. */
function ActionBar<K extends string>({
  buttons,
  onOpen,
}: {
  buttons: RecordButton<K>[];
  onOpen: (key: K) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {buttons.map((button, index) => (
        <Button
          key={button.key}
          type="button"
          variant={index === 0 ? "default" : "outline"}
          className="h-9 rounded-[10px]"
          onClick={() => onOpen(button.key)}
        >
          {button.label}
        </Button>
      ))}
    </div>
  );
}

const barClass = "flex flex-col gap-2 rounded-2xl border border-line bg-surface p-3";

/** A notice's steps in its record dialog. */
export function NoticeActions({ notice }: { notice: ConvictionNoticeRead }) {
  const permissions = useRecordPermissions();
  const [open, setOpen] = useState<NoticeActionKey | null>(null);
  const buttons = noticeButtons(notice, permissions);
  if (buttons.length === 0) return null;
  return (
    <section className={barClass}>
      <ActionBar buttons={buttons} onOpen={setOpen} />
      <NoticeActionForms
        notice={notice}
        buttons={buttons}
        open={open}
        onClose={() => setOpen(null)}
      />
    </section>
  );
}

/** A disqualification's steps in its record dialog. */
export function DisqualificationActions({
  disqualification,
}: {
  disqualification: DisqualificationRead;
}) {
  const permissions = useRecordPermissions();
  const [open, setOpen] = useState<DisqualificationActionKey | null>(null);
  const buttons = disqualificationButtons(disqualification, permissions);
  if (buttons.length === 0) return null;
  return (
    <section className={barClass}>
      <ActionBar buttons={buttons} onOpen={setOpen} />
      <DisqualificationActionForms
        disqualification={disqualification}
        buttons={buttons}
        open={open}
        onClose={() => setOpen(null)}
      />
    </section>
  );
}

/**
 * The step a list row leads with: the record's first step as a button. A click
 * opens its form over the list, not the record.
 */
export function NextStepButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button
      type="button"
      variant="outline"
      className="h-8 max-w-full rounded-[10px] border-line px-2.5 text-[13px] font-medium shadow-none"
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
    >
      <span className="truncate">{label}</span>
    </Button>
  );
}
