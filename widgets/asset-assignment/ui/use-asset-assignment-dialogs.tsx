"use client";

import { useCallback, useState, type ReactNode } from "react";

import type { AssetKind, AssetRef, AssignmentAction } from "../model/asset-kind";
import { AssignToCompanyDialog } from "./assign-to-company-dialog";
import { TransferDialog } from "./transfer-dialog";
import { UnassignToPoolDialog } from "./unassign-to-pool-dialog";

interface DialogState {
  action: AssignmentAction;
  asset: AssetRef;
  open: boolean;
}

export interface AssetAssignmentDialogs {
  /** Open one dialog for one asset — from the ⋮ menu or a table row's Assign button. */
  open: (action: AssignmentAction, asset: AssetRef) => void;
  /** The three dialogs; render once, outside any dropdown. */
  dialogs: ReactNode;
}

/**
 * State + mount point of the Assign / Unassign / Transfer dialogs of one asset
 * kind. The page owns it (a dropdown unmounts its content on close, which
 * would take an open dialog with it); the asset is kept through the closing
 * animation so the title does not blank out.
 */
export function useAssetAssignmentDialogs(kind: AssetKind): AssetAssignmentDialogs {
  const [state, setState] = useState<DialogState | null>(null);

  const open = useCallback(
    (action: AssignmentAction, asset: AssetRef) => setState({ action, asset, open: true }),
    [],
  );
  const onOpenChange = useCallback((next: boolean) => {
    if (!next) setState((prev) => (prev ? { ...prev, open: false } : prev));
  }, []);

  const isOpen = (action: AssignmentAction) => state?.action === action && state.open;
  const asset = state?.asset ?? null;

  return {
    open,
    dialogs: (
      <>
        <AssignToCompanyDialog
          kind={kind}
          asset={state?.action === "assign" ? asset : null}
          open={isOpen("assign")}
          onOpenChange={onOpenChange}
        />
        <UnassignToPoolDialog
          kind={kind}
          asset={state?.action === "unassign" ? asset : null}
          open={isOpen("unassign")}
          onOpenChange={onOpenChange}
        />
        <TransferDialog
          kind={kind}
          asset={state?.action === "transfer" ? asset : null}
          open={isOpen("transfer")}
          onOpenChange={onOpenChange}
        />
      </>
    ),
  };
}
