import { z } from "zod";

/** The documents the Rooler bot can ask a driver for (`POST /drivers/{uuid}/document-requests`). */
export const DRIVER_DOCUMENT_KINDS = [
  { value: "cdl", label: "CDL" },
  { value: "med_card", label: "Medical card" },
] as const;

export type DriverDocumentKind = (typeof DRIVER_DOCUMENT_KINDS)[number]["value"];

export const driverDocumentKindLabel = (kind: DriverDocumentKind): string =>
  DRIVER_DOCUMENT_KINDS.find((entry) => entry.value === kind)?.label ?? kind;

/** The ask comes from a document's own folder, so the form only carries the note. */
export const requestDriverDocumentFormSchema = z.object({
  note: z.string().trim().max(500, "Keep the note under 500 characters").optional(),
});

export type RequestDriverDocumentFormValues = z.infer<typeof requestDriverDocumentFormSchema>;
