"use client";

import type { InventoryAssetRead } from "@/shared/api/generated/models";
import { ConfirmDialog, showApiErrorToast, showSuccessToast } from "@/shared/ui";

import { useSendInventoryAssetForSignatureMutation } from "../../hooks/use-inventory-asset-actions";
import { signaturePrompt, type SignatureKind } from "../../model/signature";

export interface InventorySignaturePromptProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  asset: InventoryAssetRead | null;
  kind: SignatureKind;
  /** Who is asked — the row's responsible driver (a returned asset names nobody any more). */
  driverName?: string | null;
}

/**
 * After a give-out or a return of a type that asks for a signature: offer to
 * send the receipt / return form through e-sign (`POST …/send-for-signature`).
 * Never automatic, never blocking — "Not now" leaves the asset where it is;
 * the backend's 409 (no driver, no email, already sent…) reads as it comes.
 */
export function InventorySignaturePrompt({
  open,
  onOpenChange,
  asset,
  kind,
  driverName,
}: InventorySignaturePromptProps) {
  const mutation = useSendInventoryAssetForSignatureMutation();
  const copy = signaturePrompt(kind, driverName ?? asset?.responsible_driver?.name);
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={copy.title}
      description={copy.description}
      confirmLabel={copy.confirmLabel}
      pendingLabel="Sending…"
      cancelLabel="Not now"
      variant="default"
      isPending={mutation.isPending}
      onConfirm={() => {
        if (!asset) return;
        mutation.mutate(
          { uuid: asset.uuid, body: { kind } },
          {
            onSuccess: () => {
              showSuccessToast(
                kind === "receipt"
                  ? "Receipt sent for signature"
                  : "Return form sent for signature",
              );
              onOpenChange(false);
            },
            onError: (error) => showApiErrorToast(error, "Couldn't send it for signature."),
          },
        );
      }}
    />
  );
}
