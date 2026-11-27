import { z } from "zod";

/**
 * "Send documents" form. Whether a countersigner is needed depends on the
 * picked template's documents, so the dialog holds Send back for that rather
 * than the schema.
 */
export const sendDocumentsFormSchema = z.object({
  templateUuid: z.string().min(1, "Pick a template"),
  keptKeys: z.array(z.string()).min(1, "Keep at least one document"),
  /** Field source → value; blank = filled from the driver's record. */
  values: z.record(z.string(), z.string().optional()),
  countersignerUserUuid: z.string().nullable(),
  email: z.union([z.literal(""), z.email("Enter a valid email")]),
});

export type SendDocumentsFormValues = z.infer<typeof sendDocumentsFormSchema>;

export const SEND_DOCUMENTS_DEFAULTS: SendDocumentsFormValues = {
  templateUuid: "",
  keptKeys: [],
  values: {},
  countersignerUserUuid: null,
  email: "",
};
