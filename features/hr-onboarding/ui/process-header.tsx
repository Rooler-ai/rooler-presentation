"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, PlayCircle, X, XCircle } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { Spinner } from "@/shared/ui/components/spinner";
import { cn } from "@/shared/lib/cn";
import { showErrorToast, showSuccessToast } from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";

import {
  useCompleteProcessMutation,
  useStartProcessMutation,
} from "../hooks/use-process-mutations";
import { OnboardingStatus, type OnboardingProcessRead } from "../model/types";
import { ProcessStatusBadge } from "./process-status-badge";
import { daysFromNow, formatDate } from "../lib/format";

export interface ProcessHeaderProps {
  process: OnboardingProcessRead;
  onCancel: () => void;
  onMoveStage: () => void;
}

export function ProcessHeader({ process, onCancel, onMoveStage }: ProcessHeaderProps) {
  const hireKind = process.driver ? "Driver" : "Candidate";

  const startMutation = useStartProcessMutation();
  const completeMutation = useCompleteProcessMutation();
  const [completeError, setCompleteError] = useState<string | null>(null);
  const canUpdateProcess = useCan(PERMISSIONS.ONBOARDING_UPDATE);
  const canCompleteProcess = useCan(PERMISSIONS.ONBOARDING_COMPLETE);

  const handleStart = async () => {
    try {
      await startMutation.mutateAsync(process.uuid);
      showSuccessToast("Onboarding started");
    } catch (e) {
      showErrorToast(getErrorMessage(e));
    }
  };

  const handleComplete = async () => {
    setCompleteError(null);
    try {
      await completeMutation.mutateAsync(process.uuid);
      showSuccessToast("Onboarding completed");
    } catch (e) {
      const message = getErrorMessage(e);
      setCompleteError(message);
      showErrorToast(message);
    }
  };

  const isTerminal =
    process.status === OnboardingStatus.completed || process.status === OnboardingStatus.cancelled;
  const canStart = process.status === OnboardingStatus.not_started;
  const canComplete =
    process.status === OnboardingStatus.in_progress || process.status === OnboardingStatus.blocked;

  const pct = Math.max(0, Math.min(100, process.completion_percentage ?? 0));

  // Day N tile — count days since started_at, 1-based.
  const daysIn = (() => {
    if (!process.started_at) return null;
    const d = daysFromNow(process.started_at);
    if (d === null) return null;
    return Math.max(1, -d + 1);
  })();

  const stagesCount = process.stages?.length ?? 0;
  const currentIdx = (() => {
    const idx = process.stages?.findIndex((s) => s.is_current) ?? -1;
    return idx >= 0 ? idx + 1 : null;
  })();

  return (
    <header className="flex flex-col gap-4">
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            {hireKind}
          </span>
          <ProcessStatusBadge status={process.status} />
        </div>

        <div className="flex items-center gap-2">
          {canStart && canUpdateProcess ? (
            <Button
              size="sm"
              className="h-8"
              onClick={handleStart}
              disabled={startMutation.isPending}
            >
              {startMutation.isPending ? (
                <Spinner className="mr-2" />
              ) : (
                <PlayCircle className="mr-2 h-4 w-4" />
              )}
              Start onboarding
            </Button>
          ) : null}
          {canComplete && canCompleteProcess ? (
            <Button
              size="sm"
              className="h-8"
              onClick={handleComplete}
              disabled={completeMutation.isPending}
            >
              {completeMutation.isPending ? (
                <Spinner className="mr-2" />
              ) : (
                <CheckCircle2 className="mr-2 h-4 w-4" />
              )}
              Complete
            </Button>
          ) : null}
          {!isTerminal && canUpdateProcess ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-8">
                  More
                  <ChevronDown className="ml-1 h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {process.status !== OnboardingStatus.not_started &&
                (process.stages?.length ?? 0) > 1 ? (
                  <DropdownMenuItem onClick={onMoveStage}>Move stage…</DropdownMenuItem>
                ) : null}
                <DropdownMenuItem
                  onClick={onCancel}
                  className="text-destructive focus:text-destructive"
                >
                  <XCircle className="mr-2 h-4 w-4" />
                  Cancel onboarding…
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </div>
      </div>

      {/* Compact metric strip — visually a card row with hairline dividers, in
          the same vocabulary as the rest of the app's headers. */}
      <div className="grid grid-cols-2 divide-x divide-border/60 rounded-lg border bg-card/40 sm:grid-cols-4">
        <MetricTile value={`${pct}%`} label="Progress" />
        <MetricTile
          value={
            <>
              <span>{process.completed_tasks}</span>
              <span className="text-muted-foreground"> / {process.total_tasks}</span>
            </>
          }
          label="Tasks done"
        />
        <MetricTile
          value={
            currentIdx && stagesCount ? (
              <>
                <span>{currentIdx}</span>
                <span className="text-muted-foreground"> / {stagesCount}</span>
              </>
            ) : stagesCount ? (
              <span className="text-muted-foreground">— / {stagesCount}</span>
            ) : (
              <span className="text-muted-foreground">—</span>
            )
          }
          label={process.current_stage_title ? `Stage · ${process.current_stage_title}` : "Stage"}
          truncateLabel
        />
        <MetricTile
          value={
            daysIn !== null ? (
              <>
                <span className="text-muted-foreground text-base">Day </span>
                <span>{daysIn}</span>
              </>
            ) : (
              <span className="text-muted-foreground">—</span>
            )
          }
          label={
            process.started_at ? `Started ${formatDate(process.started_at)}` : "Not started yet"
          }
          truncateLabel
        />
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={cn(
            "h-full rounded-full transition-all",
            pct === 100 ? "bg-emerald-500" : "bg-blue-500",
          )}
          style={{ width: `${pct}%` }}
        />
      </div>

      {completeError ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-md border border-amber-300/60 bg-amber-50/60 px-3 py-3 text-sm text-amber-900 dark:border-amber-700/40 dark:bg-amber-950/30 dark:text-amber-100"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="flex-1 space-y-1">
            <p className="font-medium">Can&apos;t complete onboarding yet</p>
            <p className="text-amber-800/80 dark:text-amber-200/70">{completeError}</p>
          </div>
          <button
            type="button"
            onClick={() => setCompleteError(null)}
            className="rounded-sm p-0.5 text-amber-800/70 transition-colors hover:bg-amber-200/60 hover:text-amber-900 dark:text-amber-200/70 dark:hover:bg-amber-900/40"
            aria-label="Dismiss"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}
    </header>
  );
}

function MetricTile({
  value,
  label,
  truncateLabel,
}: {
  value: React.ReactNode;
  label: React.ReactNode;
  truncateLabel?: boolean;
}) {
  return (
    <div className="flex flex-col gap-0.5 px-3 py-2.5">
      <div className="text-lg font-semibold tabular-nums">{value}</div>
      <div
        className={cn(
          "text-[10px] font-medium uppercase tracking-wider text-muted-foreground",
          truncateLabel && "truncate",
        )}
      >
        {label}
      </div>
    </div>
  );
}
