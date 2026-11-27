"use client";

import * as React from "react";
import { AlertCircle, Check, X } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/kibo-ui/spinner";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { cn } from "@/shared/lib/cn";

import { usePendingStatusDecision } from "../hooks";
import type { PendingStatusChange } from "../model/dispatch";

const formatStatus = (status: string): string => status.replace(/_/g, " ");

function DecisionButtons({ pending }: { pending: PendingStatusChange }) {
  const { action, decide } = usePendingStatusDecision(pending);
  return (
    <div className="flex items-center gap-2">
      <Button
        size="sm"
        variant="outline"
        aria-label="Approve status change"
        className="h-7 gap-1 px-2 text-emerald-600 hover:text-emerald-700"
        disabled={!!action}
        onClick={(event) => {
          event.stopPropagation();
          void decide("approve");
        }}
      >
        {action === "approve" ? <Spinner className="h-3 w-3" /> : <Check className="h-3.5 w-3.5" />}
        Approve
      </Button>
      <Button
        size="sm"
        variant="outline"
        aria-label="Reject status change"
        className="h-7 gap-1 px-2 text-red-600 hover:text-red-700"
        disabled={!!action}
        onClick={(event) => {
          event.stopPropagation();
          void decide("reject");
        }}
      >
        {action === "reject" ? <Spinner className="h-3 w-3" /> : <X className="h-3.5 w-3.5" />}
        Reject
      </Button>
    </div>
  );
}

/**
 * Corner badge on the Status cell, folded in instead of a dedicated "Approval"
 * column (FRONTEND-122) — empty for the vast majority of rows, so it no
 * longer costs 180px of every row. Click opens the decision; a dispatcher
 * without `LOAD_APPROVE_STATUS` just reads the transition. This is the only
 * approval affordance in spreadsheet mode, where a full-row overlay isn't
 * feasible (jspreadsheet owns row layout, not React).
 */
export function PendingStatusBadge({ pending }: { pending: PendingStatusChange }) {
  const canApprove = useCan(PERMISSIONS.LOAD_APPROVE_STATUS);
  const transition = `${formatStatus(pending.currentStatus)} → ${formatStatus(pending.requestedStatus)}`;

  const badge = (
    <span
      title={transition}
      data-pending-badge=""
      className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-amber-500 text-white ring-2 ring-background"
      aria-hidden
    >
      <AlertCircle className="size-2.5" strokeWidth={3} />
    </span>
  );

  if (!canApprove) return badge;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Pending status change: ${transition}`}
          data-pending-badge=""
          className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-amber-500 text-white ring-2 ring-background transition-transform hover:scale-110"
          onClick={(event) => event.stopPropagation()}
        >
          <AlertCircle className="size-2.5" strokeWidth={3} />
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="w-auto p-3"
        align="end"
        onClick={(event) => event.stopPropagation()}
      >
        <p className="mb-2 text-xs font-medium text-muted-foreground">{transition}</p>
        <DecisionButtons pending={pending} />
      </PopoverContent>
    </Popover>
  );
}

/**
 * Row grid is `display: grid`, so a normal-flow child (required for
 * `position: sticky` to track the scroll container) collides with the
 * regular cells' auto-placement — the browser pushes them into a phantom
 * second row rather than let anything share row 1 with an explicitly-placed
 * item. Fixed positioning sidesteps grid layout entirely: recompute the
 * card's viewport coordinates from the row's own rect (for vertical
 * centering) and the nearest horizontally-scrolling ancestor's rect (for the
 * "just before the pinned rail" offset) on every scroll/resize. A capture-
 * phase `scroll` listener on `window` catches scrolling on any ancestor,
 * including ones we never have to identify by class name.
 */
function useFloatingCardPosition(offsetRight: number) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [style, setStyle] = React.useState<React.CSSProperties>({ visibility: "hidden" });

  React.useLayoutEffect(() => {
    const card = ref.current;
    const row = card?.closest('[role="row"]');
    if (!card || !row) return;

    const update = () => {
      const rowRect = row.getBoundingClientRect();
      let scrollParent: HTMLElement | null = row.parentElement;
      while (scrollParent && scrollParent.scrollWidth <= scrollParent.clientWidth) {
        scrollParent = scrollParent.parentElement;
      }
      const viewportRight = scrollParent?.getBoundingClientRect().right ?? window.innerWidth;
      setStyle({
        position: "fixed",
        top: rowRect.top + rowRect.height / 2,
        right: window.innerWidth - viewportRight + offsetRight + 12,
        transform: "translateY(-50%)",
      });
    };

    update();
    window.addEventListener("scroll", update, { capture: true, passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update, { capture: true });
      window.removeEventListener("resize", update);
    };
  }, [offsetRight]);

  return { ref, style };
}

/**
 * Grid-mode row affordance (FRONTEND-122): a floating card over the row —
 * not a full backdrop — anchored to the right, just before the pinned
 * Chat/Email rail so it never covers the load's own data. Spreadsheet mode
 * falls back to {@link PendingStatusBadge} — see its own docstring.
 */
export function PendingStatusRowOverlay({
  pending,
  /** Right offset (px) — the pinned integration rail's total width, so the
   * card's own right edge lands just before Chat/Email, never under them. */
  offsetRight,
}: {
  pending: PendingStatusChange;
  offsetRight: number;
}) {
  const canApprove = useCan(PERMISSIONS.LOAD_APPROVE_STATUS);
  const { ref, style } = useFloatingCardPosition(offsetRight);
  return (
    <div
      ref={ref}
      className={cn(
        "z-20 flex animate-in items-center gap-3",
        "rounded-xl border border-line bg-surface px-3 py-2 shadow-lg",
        "fade-in zoom-in-95 duration-200",
      )}
      style={style}
    >
      <span className="whitespace-nowrap text-sm font-medium text-label">
        {formatStatus(pending.currentStatus)} → {formatStatus(pending.requestedStatus)}
      </span>
      {canApprove ? (
        <DecisionButtons pending={pending} />
      ) : (
        <span className="whitespace-nowrap text-xs text-muted-foreground">
          Awaiting dispatcher approval
        </span>
      )}
    </div>
  );
}
