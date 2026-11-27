import type { InventoryAssetRead } from "@/shared/api/generated/models";

/** The type asks the driver to e-sign its receipt / return form (`requires_signature`). */
export const assetRequiresSignature = (asset: InventoryAssetRead): boolean =>
  asset.requires_signature ?? asset.asset_type.requires_signature ?? false;

/** What a give-out or a return leaves to sign, if the type asks for it. */
export type SignatureKind = "receipt" | "return";

export const signaturePrompt = (kind: SignatureKind, driver: string | null | undefined) => {
  const who = driver ? driver : "the driver";
  return kind === "receipt"
    ? {
        title: `Ask ${who} to sign the receipt?`,
        description:
          "The receipt goes out through e-sign to the responsible driver's email. Signing never holds the asset back.",
        confirmLabel: "Send the receipt",
      }
    : {
        title: `Ask ${who} to sign the return form?`,
        description:
          "The return form goes out through e-sign to the driver who handed the asset back.",
        confirmLabel: "Send the return form",
      };
};
