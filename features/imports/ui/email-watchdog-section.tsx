"use client";

import { useState } from "react";

import type { ImportCommitResponse, ImportRunRead } from "@/shared/api/generated/models";
import { formatDateTime } from "@/shared/lib/format";
import { PERMISSIONS, usePermissions } from "@/shared/rbac";
import { useSingleCompanyId } from "@/shared/tenancy";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/ui/components/alert-dialog";
import { Button } from "@/shared/ui/components/button";
import { CompactErrorFallback, ReportingBoundary } from "@/shared/ui/error-boundary";
import { IconMail02, IconRefreshCw } from "@/shared/ui/icons";
import { SettingRow, SettingsSection } from "@/shared/ui/settings-page";
import { showApiErrorToast, showInfoToast, showSuccessToast } from "@/shared/ui/toast-helpers";

import { useTaskStore } from "@/entities/task/model/task-store";

import { IMPORT_KIND_PERMISSION } from "../lib/import-kind-permission";
import { KIND_LABELS } from "../lib/kind-labels";
import {
  useCommitStagedRunAsyncMutation,
  useCommitStagedRunMutation,
  useStagedEmailRunsQuery,
} from "../hooks/use-staged-email-runs";
import { EmailRulesSection } from "./email-rules";

/** Mirrors the wizard's threshold — bigger sheets commit in the background. */
const ASYNC_ROWS_THRESHOLD = 1000;

/** Which lists go stale when a statement of this kind lands (same roots the
 * table pages pass to their ImportButton). */
const INVALIDATE_ROOTS: Record<string, string[][]> = {
  fuel: [["fuel-transactions"]],
  toll: [["tolls"]],
};

function commitToast(result: ImportCommitResponse) {
  const s = result.stats;
  showSuccessToast(
    `Statement imported: ${s?.created ?? 0} created · ${s?.updated ?? 0} updated` +
      ((s?.failed ?? 0) > 0 ? ` · ${s?.failed} failed` : ""),
  );
}

/**
 * The email-watchdog sections of Account settings › Email rules (BAC-321):
 * statements a rule fetched and staged for review (a section shown only while
 * there are some), then the rules themselves. A rule only ever sees mail in a
 * mailbox somebody here has connected. Sections only — the route renders the
 * page column and its header.
 */
export function EmailWatchdogSection() {
  // Deep links can mount this before auth/me resolves — hold fetches until
  // permissions are known (same guard the rules section uses internally).
  const permissions = usePermissions();
  const canRead = permissions?.includes(PERMISSIONS.IMPORT_RULE_READ) ?? false;

  const runsQuery = useStagedEmailRunsQuery({ enabled: canRead });
  const commitMutation = useCommitStagedRunMutation();
  const commitAsyncMutation = useCommitStagedRunAsyncMutation();
  const addTask = useTaskStore((state) => state.addTask);

  const [confirmTarget, setConfirmTarget] = useState<ImportRunRead | null>(null);
  const isCommitting = commitMutation.isPending || commitAsyncMutation.isPending;

  const stagedRuns = runsQuery.data?.items ?? [];
  // Staged runs span the selection; name each run's company only when several
  // are in view. A run commits into ITS company whatever the selection.
  const showCompany = useSingleCompanyId() === null;
  // Committing writes rows of the run's kind — same create right as the wizard.
  const canCommit = (run: ImportRunRead) =>
    permissions?.includes(IMPORT_KIND_PERMISSION[run.kind]) ?? false;

  const commitRun = async (run: ImportRunRead) => {
    const invalidateKeys = INVALIDATE_ROOTS[run.kind] ?? [];
    try {
      if ((run.row_count ?? 0) > ASYNC_ROWS_THRESHOLD) {
        await commitAsyncMutation.mutateAsync({ kind: run.kind, runUuid: run.uuid });
        addTask({
          id: run.uuid,
          type: "import",
          title: `Import ${KIND_LABELS[run.kind]}${run.original_filename ? ` — ${run.original_filename}` : ""}`,
          message: "Queued…",
          meta: { invalidateKeys },
        });
        showInfoToast("Big sheet — importing in the background, watch the task card.");
      } else {
        const result = await commitMutation.mutateAsync({ kind: run.kind, runUuid: run.uuid });
        commitToast(result);
      }
    } catch (error) {
      showApiErrorToast(error, "Could not import the statement.");
    } finally {
      setConfirmTarget(null);
    }
  };

  if (permissions !== undefined && !canRead) return null;

  return (
    <>
      {/* No placeholder while loading: the section only exists while runs wait. */}
      {runsQuery.isError ? (
        <CompactErrorFallback
          message="Couldn't load the statements waiting for review."
          onRetry={() => void runsQuery.refetch()}
        />
      ) : stagedRuns.length > 0 ? (
        <SettingsSection
          id="email-rules-staged"
          title={`${stagedRuns.length} statement${stagedRuns.length === 1 ? "" : "s"} waiting for review`}
        >
          {stagedRuns.map((run) => (
            <SettingRow
              key={run.uuid}
              label={
                <span className="flex min-w-0 items-center gap-2">
                  <IconMail02 className="size-4 shrink-0 text-label-tertiary" aria-hidden />
                  <span className="break-all">{run.original_filename ?? "(unnamed file)"}</span>
                </span>
              }
              badge={
                <span className="inline-flex h-6 shrink-0 items-center rounded-[14px] bg-surface-secondary px-2 text-xs leading-[18px] font-medium text-label-tertiary">
                  {showCompany ? `${run.company.name} · ` : ""}
                  {KIND_LABELS[run.kind]}
                  {run.row_count != null ? ` · ${run.row_count} rows` : ""}
                </span>
              }
              description={
                <>
                  {/* source_meta is an open dict — guard every read. */}
                  {typeof run.source_meta?.from === "string" ? `From ${run.source_meta.from}` : ""}
                  {typeof run.source_meta?.subject === "string"
                    ? ` — “${run.source_meta.subject}”`
                    : ""}
                  {run.created_at ? ` · ${formatDateTime(run.created_at)}` : ""}
                </>
              }
              control={
                canCommit(run) ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-8 rounded-[10px] px-3"
                    disabled={isCommitting}
                    onClick={() => setConfirmTarget(run)}
                  >
                    Review & commit
                  </Button>
                ) : null
              }
            />
          ))}
        </SettingsSection>
      ) : null}

      <ReportingBoundary name="settings-email-rules-list" variant="compact">
        <EmailRulesSection />
      </ReportingBoundary>

      {/* A robot fetched this money sheet from an unverified sender — the
          confirm spells out exactly what is about to be written. */}
      <AlertDialog
        open={confirmTarget !== null}
        onOpenChange={(open) => (!open ? setConfirmTarget(null) : undefined)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Import this emailed statement?</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmTarget
                ? `${confirmTarget.original_filename ?? "The file"} (${KIND_LABELS[confirmTarget.kind]}${
                    confirmTarget.row_count != null ? `, ${confirmTarget.row_count} rows` : ""
                  })` +
                  (typeof confirmTarget.source_meta?.from === "string"
                    ? ` arrived from ${confirmTarget.source_meta.from}.`
                    : " arrived by email.") +
                  ` Rows will be written into ${confirmTarget.company.name} with the automatic column mapping.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isCommitting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={isCommitting}
              onClick={(e) => {
                // Keep the dialog open while the commit runs.
                e.preventDefault();
                if (confirmTarget) void commitRun(confirmTarget);
              }}
            >
              {isCommitting && <IconRefreshCw className="mr-1.5 size-4 animate-spin" aria-hidden />}
              Import statement
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
