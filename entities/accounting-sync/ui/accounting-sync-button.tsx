"use client";

import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { IconRefreshCw } from "@/shared/ui/icons";

import { useAccountingSyncBusy } from "../hooks/use-accounting-sync-busy";

/** What every Sync control is called — the dialog it opens names the platform. */
const SYNC_LABEL = "Sync";

/** What a Sync control says while it waits for the sync that is on its way. */
const BUSY_HINT = "Another sync is running";

export interface AccountingSyncButtonProps {
  /** Opens `AccountingSyncDialog` for the document. */
  onSync: () => void;
  /** A write the sync would race is in flight — a status change, a payment being saved. */
  disabled?: boolean;
  /**
   * `outline` (default) — the 36px bordered icon button of a detail header's
   * action cluster. `ghost` — the 32px borderless one of a table row's actions.
   */
  variant?: "outline" | "ghost";
  className?: string;
}

/**
 * "Sync" on one document — a bill, a settlement, an invoice, a payment row. It
 * opens the sync dialog, where the platform is picked; the sync then runs as a
 * background task and its card says the answer:
 * the document is booked, booked again when it changed, or taken back out when
 * it no longer belongs in the books. Render it only when
 * `useAccountingSyncOffer` offers it and the user may update the document.
 */
export function AccountingSyncButton({
  onSync,
  disabled = false,
  variant = "outline",
  className,
}: AccountingSyncButtonProps) {
  const anotherSyncRuns = useAccountingSyncBusy();
  return (
    <Button
      type="button"
      variant={variant}
      size="icon"
      className={cn(
        variant === "outline" ? "size-9 rounded-[10px] shadow-none" : "h-8 w-8",
        className,
      )}
      onClick={onSync}
      disabled={disabled || anotherSyncRuns}
      aria-label={SYNC_LABEL}
      title={anotherSyncRuns ? BUSY_HINT : SYNC_LABEL}
    >
      <IconRefreshCw className={cn("size-4", variant === "ghost" && "text-muted-foreground")} />
    </Button>
  );
}

export interface AccountingSyncBulkButtonProps {
  /** Opens `AccountingSyncDialog` for the checked rows. */
  onSync: () => void;
  /** Another bulk action of the table is in flight. */
  disabled?: boolean;
}

/**
 * "Sync" in a table's selection bar — beside the bar's other buttons, or
 * beside the "N selected" menu. Render it only when the list is offered the
 * action (`useAccountingSyncListOffer` + the list's own update permission).
 */
export function AccountingSyncBulkButton({
  onSync,
  disabled = false,
}: AccountingSyncBulkButtonProps) {
  const anotherSyncRuns = useAccountingSyncBusy();
  return (
    <Button
      type="button"
      variant="outline"
      className="shrink-0"
      disabled={disabled || anotherSyncRuns}
      title={anotherSyncRuns ? BUSY_HINT : undefined}
      onClick={onSync}
    >
      <IconRefreshCw className="size-4" aria-hidden />
      {SYNC_LABEL}
    </Button>
  );
}
