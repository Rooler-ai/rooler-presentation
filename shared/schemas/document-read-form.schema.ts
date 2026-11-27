import { z } from "zod";

import { companyUuidSchema } from "@/shared/tenancy";

export interface DocumentReadFormOptions {
  /** How many files one read takes (the Safety reads take six). */
  maxFiles: number;
  /** The error under an empty dropzone — "Attach the ticket's photos". */
  attachMessage: string;
}

/**
 * The first step of a create page's Auto tab that reads a document for a
 * driver (a ticket's photos, an MVR): the company under several, the driver
 * the files are stored on, and the files themselves (the dropzone's rows,
 * `useUploadFiles`). What the read returns seeds the full form on the next
 * step; nothing here is saved on its own.
 */
export const documentReadFormSchema = ({ maxFiles, attachMessage }: DocumentReadFormOptions) =>
  z.object({
    company_uuid: companyUuidSchema(true),
    driver_uuid: z.string().min(1, "Choose the driver."),
    files: z
      .array(z.any())
      .min(1, attachMessage)
      .max(maxFiles, `Up to ${maxFiles} files in one read.`),
  });

export type DocumentReadFormValues = z.infer<ReturnType<typeof documentReadFormSchema>>;

export const DOCUMENT_READ_FORM_DEFAULTS: DocumentReadFormValues = {
  company_uuid: "",
  driver_uuid: "",
  files: [],
};
