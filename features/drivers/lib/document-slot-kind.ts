import type { DriverDocumentKind } from "@/shared/schemas";

/**
 * Which document a driver's slot holds, when it is one the Rooler bot can ask
 * for — the file the driver sends lands in the slot's own folder and becomes
 * its current version, so the request belongs in that slot. Null for every
 * other slot.
 */
export function documentKindOfSlot(slotCode: string | null | undefined): DriverDocumentKind | null {
  const code = slotCode
    ?.trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  if (code === "cdl") return "cdl";
  if (code === "med_card" || code === "medical_card") return "med_card";
  return null;
}
