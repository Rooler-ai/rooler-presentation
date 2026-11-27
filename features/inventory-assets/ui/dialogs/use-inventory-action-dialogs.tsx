"use client";

import { useCallback, useState, type ReactNode } from "react";

import type { InventoryAssetRead } from "@/shared/api/generated/models";

import { assetRequiresSignature, type SignatureKind } from "../../model/signature";
import type { InventoryAssetAction } from "../../model/status";
import { InventoryAssignDialog } from "./inventory-assign-dialog";
import { InventoryReturnDialog } from "./inventory-return-dialog";
import { InventorySignaturePrompt } from "./inventory-signature-prompt";
import { InventoryStatusDialog } from "./inventory-status-dialog";

/** What a row's pill asked for; the matching dialog opens on it. */
interface PendingInventoryAction {
  asset: InventoryAssetRead;
  action: InventoryAssetAction;
}

interface SignatureAsk {
  asset: InventoryAssetRead;
  kind: SignatureKind;
  /** Who signs — after a return the asset is back in stock and names nobody, so the row's driver is kept. */
  driverName: string | null;
}

/**
 * The row pills' dialogs — Assign / Move, Return, Set status and, after a
 * give-out or a return of a type that asks for one, the offer to send the
 * receipt / return form for signature. Owned by whoever lists assets (the
 * type page, the driver tab): hand `onAction` to the columns, mount `dialogs`
 * once beside the grid.
 */
export function useInventoryActionDialogs(): {
  onAction: (asset: InventoryAssetRead, action: InventoryAssetAction) => void;
  dialogs: ReactNode;
} {
  const [pending, setPending] = useState<PendingInventoryAction | null>(null);
  // The dialog stays mounted while it fades out, so the asset it shows survives the close.
  const [dialogOpen, setDialogOpen] = useState(false);
  const [signatureAsk, setSignatureAsk] = useState<SignatureAsk | null>(null);
  const [signatureOpen, setSignatureOpen] = useState(false);

  const onAction = useCallback((asset: InventoryAssetRead, action: InventoryAssetAction) => {
    setPending({ asset, action });
    setDialogOpen(true);
  }, []);
  const offerSignature = useCallback(
    (asset: InventoryAssetRead, kind: SignatureKind, driverName: string | null | undefined) => {
      if (!assetRequiresSignature(asset)) return;
      setSignatureAsk({ asset, kind, driverName: driverName ?? null });
      setSignatureOpen(true);
    },
    [],
  );

  const dialogs = (
    <>
      <InventoryAssignDialog
        open={dialogOpen && (pending?.action === "assign" || pending?.action === "move")}
        onOpenChange={setDialogOpen}
        asset={pending?.asset ?? null}
        mode={pending?.action === "move" ? "move" : "assign"}
        onDone={(asset) => offerSignature(asset, "receipt", asset.responsible_driver?.name)}
      />
      <InventoryReturnDialog
        open={dialogOpen && pending?.action === "return"}
        onOpenChange={setDialogOpen}
        asset={pending?.asset ?? null}
        onReturned={(asset) =>
          offerSignature(asset, "return", pending?.asset.responsible_driver?.name)
        }
      />
      <InventoryStatusDialog
        open={dialogOpen && pending?.action === "set_status"}
        onOpenChange={setDialogOpen}
        asset={pending?.asset ?? null}
      />
      <InventorySignaturePrompt
        open={signatureOpen}
        onOpenChange={setSignatureOpen}
        asset={signatureAsk?.asset ?? null}
        kind={signatureAsk?.kind ?? "receipt"}
        driverName={signatureAsk?.driverName ?? null}
      />
    </>
  );

  return { onAction, dialogs };
}
