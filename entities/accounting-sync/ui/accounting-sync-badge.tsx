"use client";

import { cn } from "@/shared/lib/cn";
import { OutlineStatusBadge, StatusBadge } from "@/shared/ui";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconAlertTriangle, IconCheckCircle } from "@/shared/ui/icons";

import {
  accountingSyncStatusView,
  accountingSyncSummaryView,
  accountingSystemName,
  type AccountingSyncState,
  type AccountingSyncSummary,
  type AccountingSyncTone,
} from "../model/accounting-sync";

const TONE_TEXT: Record<AccountingSyncTone, string> = {
  success: "text-accent-green",
  danger: "text-accent-red",
  progress: "text-accent-blue",
  muted: "text-label-secondary",
};

const TONE_DOT: Record<AccountingSyncTone, string> = {
  success: "var(--accent-green)",
  danger: "var(--accent-red)",
  progress: "var(--accent-blue)",
  muted: "var(--label-tertiary)",
};

const TONE_ICON: Partial<Record<AccountingSyncTone, typeof IconCheckCircle>> = {
  success: IconCheckCircle,
  danger: IconAlertTriangle,
};

export interface AccountingSyncBadgeProps {
  /** The document's `accounting_sync`. */
  sync: AccountingSyncState | null | undefined;
  /**
   * `pill` (default) — "QuickBooks: Synced" in the outline status pill, for a
   * page header or a rail row. `dot` — the bare status after a coloured dot,
   * for a table cell under the "Sync" column (the system is named on hover).
   */
  variant?: "pill" | "dot";
  /**
   * What a document never synced reads as — a list's status column passes
   * "Not synced", so every row answers "is it in the books?". Left out, such a
   * document draws nothing (a page header has no place for a non-status).
   */
  emptyLabel?: string;
  className?: string;
}

/**
 * Where a document stands in the accounting system: synced, failed, skipped,
 * removed or on its way. Hovering (or focusing) it gives the sentence behind
 * the word — the QuickBooks id and when, or the provider's own error.
 */
export function AccountingSyncBadge({
  sync,
  variant = "pill",
  emptyLabel,
  className,
}: AccountingSyncBadgeProps) {
  if (!sync) {
    return emptyLabel ? (
      <StatusBadge label={emptyLabel} color={TONE_DOT.muted} className={className} />
    ) : null;
  }
  const view = accountingSyncStatusView(sync);

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {/* Focusable, so the sentence is a Tab away without a mouse. */}
        <span tabIndex={0} className="inline-flex max-w-full shrink-0 rounded-lg outline-offset-2">
          {variant === "dot" ? (
            <StatusBadge label={view.label} color={TONE_DOT[view.tone]} className={className} />
          ) : (
            <OutlineStatusBadge
              label={`${accountingSystemName(sync.provider_key)}: ${view.label}`}
              className={cn(TONE_TEXT[view.tone], className)}
              icon={TONE_ICON[view.tone]}
            />
          )}
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-sm whitespace-pre-wrap break-words">
        {view.detail}
      </TooltipContent>
    </Tooltip>
  );
}

export interface AccountingSyncSummaryBadgeProps {
  /** The batch row's `accounting_sync_summary`. */
  summary: AccountingSyncSummary | null | undefined;
  /** "QuickBooks" — for the sentence behind the count. */
  systemName?: string;
  className?: string;
}

/**
 * A batch row's place in the accounting system — a bills batch, a payroll run,
 * an AR batch: "3 of 5" of its documents are in the books, green once all are,
 * red while one has failed. A batch is never synced itself; the count is of
 * the documents inside. A batch with no documents reads as a muted "—".
 */
export function AccountingSyncSummaryBadge({
  summary,
  systemName,
  className,
}: AccountingSyncSummaryBadgeProps) {
  const view = accountingSyncSummaryView(summary, systemName);
  if (!view) return <span className="text-muted-foreground">—</span>;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0} className="inline-flex max-w-full shrink-0 rounded-lg outline-offset-2">
          <StatusBadge label={view.label} color={TONE_DOT[view.tone]} className={className} />
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-sm">{view.detail}</TooltipContent>
    </Tooltip>
  );
}
