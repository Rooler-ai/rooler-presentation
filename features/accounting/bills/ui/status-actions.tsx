"use client";

import { useState } from "react";

import { ConfirmDialog } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import type { StatusBadgeConfig } from "../model/status-config";

export interface StatusActionsProps<S extends string> {
  /** Allowed next statuses to offer — one button per target. */
  targets: S[];
  /** Display config per status (only `.label` is used here). */
  config: Record<S, StatusBadgeConfig>;
  onTransition: (target: S) => void;
  isPending?: boolean;
  /** Which target, if any, is the "walk it back" edge — rendered quieter
   * (`ghost`) since stepping forward is the primary path. */
  isQuiet?: (target: S) => boolean;
}

/**
 * The lifecycle actions as buttons, one per allowed transition — not a
 * dropdown. The header already shows the current status via `StatusBadge`,
 * so a `Select` whose *closed* face repeated that value added nothing; a
 * button says what will happen ("Posted", "Mark paid") instead of asking the
 * user to open a menu to find out. Same shape as the AP rail's
 * `PayrollRunStatusActions`/`SettlementStatusActions`.
 *
 * The target is still staged in a confirm dialog — the change is visible to
 * everyone.
 */
export function StatusActions<S extends string>({
  targets,
  config,
  onTransition,
  isPending,
  isQuiet,
}: StatusActionsProps<S>) {
  const [pendingTarget, setPendingTarget] = useState<S | null>(null);

  if (!targets.length) return null;

  const handleConfirm = () => {
    if (!pendingTarget) return;
    onTransition(pendingTarget);
    setPendingTarget(null);
  };

  return (
    <>
      <div className="flex shrink-0 items-center gap-2">
        {targets.map((target) => (
          <Button
            key={target}
            type="button"
            variant={isQuiet?.(target) ? "ghost" : "outline"}
            className="h-9 shrink-0 rounded-[10px]"
            disabled={isPending}
            onClick={() => setPendingTarget(target)}
          >
            {config[target].label}
          </Button>
        ))}
      </div>

      <ConfirmDialog
        open={pendingTarget !== null}
        onOpenChange={(open) => {
          if (!open) setPendingTarget(null);
        }}
        title={pendingTarget === null ? "" : `Change status to ${config[pendingTarget].label}?`}
        description="The server validates the transition. This cannot be undone from here."
        confirmLabel="Confirm"
        pendingLabel="Updating…"
        variant="default"
        contentClassName="sm:max-w-sm"
        isPending={isPending}
        onConfirm={handleConfirm}
      />
    </>
  );
}
