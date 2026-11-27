"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";

import type { ResurfaceSnoozeMonths } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ConfirmDialog, showSuccessToast } from "@/shared/ui";

import { useArchivedCaseErrorToast } from "../hooks/use-candidate-case-lifecycle";
import {
  useSnoozeResurfaceMutation,
  useStopResurfaceMutation,
} from "../hooks/use-candidate-resurface";
import type { SnoozeMonths } from "../lib/resurface";
import { ReengageCaseDialog, RestoreCaseDialog } from "./detail/case-lifecycle-dialogs";

/** The archived case an action works on — a board card's or a list row's. */
export interface ArchivedCaseTarget {
  uuid: string;
  name: string;
  /** The stage it was archived in — Restore's "goes back to …". */
  stage: string | null;
  needsClearinghouseQuery: boolean;
}

type Open = { kind: "reengage" | "restore" | "stop"; target: ArchivedCaseTarget } | null;

/**
 * Re-engage, Restore, Snooze (3, 6, 12 months) and Don't resurface on an
 * archived case outside its page — the board's Eligible again cards and the
 * Archived tab's rows. Returns `actions` (the commands and what the viewer
 * may do) and `dialogs` to render once. Re-engage and Restore need `hiring_case:archive`;
 * Snooze and Don't resurface `candidate:update` (what their routes check).
 */
export function useArchivedCaseActions() {
  const [open, setOpen] = useState<Open>(null);
  const canArchive = useCan(PERMISSIONS.HIRING_CASE_ARCHIVE);
  const canUpdate = useCan(PERMISSIONS.CANDIDATE_UPDATE);
  const snoozeMutation = useSnoozeResurfaceMutation();
  const stopMutation = useStopResurfaceMutation();
  const errorToast = useArchivedCaseErrorToast();
  const close = useCallback(() => setOpen(null), []);

  const reengage = useCallback(
    (target: ArchivedCaseTarget) => setOpen({ kind: "reengage", target }),
    [],
  );
  const restore = useCallback(
    (target: ArchivedCaseTarget) => setOpen({ kind: "restore", target }),
    [],
  );
  const stopResurface = useCallback(
    (target: ArchivedCaseTarget) => setOpen({ kind: "stop", target }),
    [],
  );
  const { mutate: snoozeMutate } = snoozeMutation;
  const snooze = useCallback(
    (target: ArchivedCaseTarget, months: SnoozeMonths) =>
      snoozeMutate(
        { uuid: target.uuid, months: months as ResurfaceSnoozeMonths },
        {
          onSuccess: (candidate) =>
            showSuccessToast(
              candidate.eligible_again_on
                ? `Snoozed for ${months} months — ${target.name} is back on ${formatDate(candidate.eligible_again_on)}.`
                : `Snoozed for ${months} months.`,
            ),
          onError: (error) =>
            void errorToast(error, { caseUuid: target.uuid, fallback: "Could not snooze." }),
        },
      ),
    [snoozeMutate, errorToast],
  );

  const dialogs: ReactNode = (
    <>
      {open?.kind === "reengage" ? (
        <ReengageCaseDialog
          caseUuid={open.target.uuid}
          name={open.target.name}
          open
          onOpenChange={(next) => !next && close()}
          needsClearinghouseQuery={open.target.needsClearinghouseQuery}
        />
      ) : null}
      {open?.kind === "restore" ? (
        <RestoreCaseDialog
          caseUuid={open.target.uuid}
          name={open.target.name}
          open
          onOpenChange={(next) => !next && close()}
          stage={open.target.stage}
        />
      ) : null}
      {open?.kind === "stop" ? (
        <ConfirmDialog
          open
          onOpenChange={(next) => !next && close()}
          title="Don't resurface?"
          description={`${open.target.name} won't come back as Eligible again. The archived case is kept for a year after the archive; you can still re-engage it.`}
          variant="default"
          confirmLabel="Don't resurface"
          isPending={stopMutation.isPending}
          onConfirm={() => {
            const target = open.target;
            stopMutation.mutate(target.uuid, {
              onSuccess: () => {
                showSuccessToast(`${target.name} won't come back as Eligible again.`);
                close();
              },
              onError: (error) =>
                void errorToast(error, {
                  caseUuid: target.uuid,
                  fallback: "Could not turn resurfacing off.",
                }),
            });
          }}
        />
      ) : null}
    </>
  );

  const isSnoozing = snoozeMutation.isPending;
  // Stable while nothing changes, so a table's columns don't rebuild per render.
  const actions = useMemo(
    () => ({
      canReengage: canArchive,
      canRestore: canArchive,
      canResurface: canUpdate,
      reengage,
      restore,
      snooze,
      stopResurface,
      isSnoozing,
    }),
    [canArchive, canUpdate, reengage, restore, snooze, stopResurface, isSnoozing],
  );

  return { actions, dialogs };
}

export type ArchivedCaseActions = ReturnType<typeof useArchivedCaseActions>["actions"];
