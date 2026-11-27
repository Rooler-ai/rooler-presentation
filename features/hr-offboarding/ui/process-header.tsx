"use client";

import { CheckCircle2, ChevronDown } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { cn } from "@/shared/lib/cn";
import { formatDate as formatDateOnly } from "@/shared/lib/format";

import { stillWorking } from "../model/separation";
import { OffboardingStatus, type OffboardingProcessRead } from "../model/types";
import { ProcessStatusBadge } from "./process-status-badge";
import { daysFromNow, formatDate } from "../lib/format";

export interface ProcessHeaderProps {
  process: OffboardingProcessRead;
  onMoveStage: () => void;
  onComplete: () => void;
  onCancel: () => void;
}

/**
 * The contract's state is the API's: `contract_ended_at` null means the driver
 * still works. Cancel exists only then; after the contract ended it's a re-hire.
 */
export function ProcessHeader({ process, onMoveStage, onComplete, onCancel }: ProcessHeaderProps) {
  const canUpdateProcess = useCan(PERMISSIONS.OFFBOARDING_UPDATE);
  const working = stillWorking(process);

  const isTerminal =
    process.status === OffboardingStatus.completed ||
    process.status === OffboardingStatus.cancelled;
  const canComplete =
    process.status === OffboardingStatus.in_progress ||
    process.status === OffboardingStatus.blocked;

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
            Driver
          </span>
          <ProcessStatusBadge status={process.status} />
          <span className="text-xs text-label-secondary">
            {working
              ? process.effective_on
                ? `Works until ${formatDateOnly(process.effective_on)}`
                : "Still working"
              : process.contract_ended_at
                ? `Contract ended ${formatDate(process.contract_ended_at)}`
                : null}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {canComplete && canUpdateProcess ? (
            <Button size="sm" className="h-8" onClick={onComplete}>
              <CheckCircle2 className="mr-2 h-4 w-4" />
              Complete
            </Button>
          ) : null}
          {!isTerminal && canUpdateProcess && ((process.stages?.length ?? 0) > 1 || working) ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-8">
                  More
                  <ChevronDown className="ml-1 h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {(process.stages?.length ?? 0) > 1 ? (
                  <DropdownMenuItem onClick={onMoveStage}>Move stage…</DropdownMenuItem>
                ) : null}
                {working ? (
                  <DropdownMenuItem onClick={onCancel}>Cancel offboarding…</DropdownMenuItem>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </div>
      </div>

      {/* Why this driver is leaving — the piece of context offboarding has and
          onboarding doesn't. `reason` reads null if the category was deleted
          later; the free-text note survives either way. */}
      {process.reason || process.reason_note ? (
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 rounded-lg border bg-card/40 px-3 py-2 text-sm">
          <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            Reason
          </span>
          <span className="font-medium">{process.reason?.name ?? "—"}</span>
          {process.reason_note ? (
            <span className="text-muted-foreground">· {process.reason_note}</span>
          ) : null}
        </div>
      ) : null}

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
          label={process.started_at ? `Started ${formatDate(process.started_at)}` : "Not started"}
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
