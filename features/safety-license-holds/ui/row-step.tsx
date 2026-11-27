"use client";

import { useCallback, useState } from "react";

import type { AttentionRow } from "../lib/attention";
import type { DisqualificationActionKey, NoticeActionKey } from "../lib/license-hold-format";
import { emptyCell } from "./list-cells";
import {
  DisqualificationActionForms,
  NextStepButton,
  NoticeActionForms,
  disqualificationButtons,
  noticeButtons,
  useRecordPermissions,
  type RecordPermissions,
} from "./record-actions";

/**
 * The lists' "Next step": a row leads with the first step the backend offers
 * (`actions[]`, behind its permission) and its form opens over the list. The
 * record's other steps stay in the record.
 */

type RowStep = { row: AttentionRow; key: NoticeActionKey | DisqualificationActionKey };

const buttonsOf = (row: AttentionRow, permissions: RecordPermissions) =>
  row.kind === "notice"
    ? noticeButtons(row.record, permissions)
    : disqualificationButtons(row.record, permissions);

/** One list's step state: the cell to render per row, and the form to mount once beside the table. */
export function useRowSteps() {
  const { canManage, canRecord } = useRecordPermissions();
  const [step, setStep] = useState<RowStep | null>(null);
  const close = () => setStep(null);
  const permissions = { canManage, canRecord };

  /* Stable while the permissions are: the lists memoise their columns on it. */
  const renderStep = useCallback(
    (row: AttentionRow) => {
      const first = buttonsOf(row, { canManage, canRecord })[0];
      if (!first) return emptyCell;
      return (
        <NextStepButton label={first.label} onClick={() => setStep({ row, key: first.key })} />
      );
    },
    [canManage, canRecord],
  );

  const forms = !step ? null : step.row.kind === "notice" ? (
    <NoticeActionForms
      notice={step.row.record}
      buttons={noticeButtons(step.row.record, permissions)}
      open={step.key as NoticeActionKey}
      onClose={close}
    />
  ) : (
    <DisqualificationActionForms
      disqualification={step.row.record}
      buttons={disqualificationButtons(step.row.record, permissions)}
      open={step.key as DisqualificationActionKey}
      onClose={close}
    />
  );

  return { renderStep, forms };
}
