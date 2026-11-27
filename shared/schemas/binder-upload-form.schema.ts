import { z } from "zod";

/**
 * What the binder takes (backend answer 4): a PDF or a photo — these MIME
 * types, or (a file with no type) these extensions — up to 50 MB per file;
 * anything else is a 422.
 */
export const BINDER_UPLOAD_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
] as const;
export const BINDER_UPLOAD_EXTENSIONS = [
  ".pdf",
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".heic",
  ".heif",
] as const;
/** The file input's `accept`: the MIME types, then the extensions. */
export const BINDER_UPLOAD_ACCEPT = [...BINDER_UPLOAD_MIME_TYPES, ...BINDER_UPLOAD_EXTENSIONS].join(
  ",",
);
/** 50 MB per file. */
export const BINDER_UPLOAD_MAX_SIZE = 50 * 1024 * 1024;

/** Whether the binder takes this file's type — by MIME type, or by extension when it has none. */
export function isBinderUploadType(file: Blob): boolean {
  const type = file.type.toLowerCase();
  if (type !== "") return (BINDER_UPLOAD_MIME_TYPES as readonly string[]).includes(type);
  const name = file instanceof File ? file.name.toLowerCase() : "";
  return BINDER_UPLOAD_EXTENSIONS.some((extension) => name.endsWith(extension));
}

/**
 * Upload or replace one truck-binder document (§38, `POST
 * /fleet/binders/{truck_uuid}/documents/{document_type}/file`). The file is
 * required; the dates are optional ISO `YYYY-MM-DD` strings ("" = not given)
 * except the expiry of a type that `requires_expiry` — the form carries that
 * flag from the row so the rule stays here, next to the others, and testable.
 * The server checks the same two rules (422) and its sentence wins if they drift.
 */
export const binderUploadFormSchema = z
  .object({
    /** The picked PDF or photo (`BINDER_UPLOAD_ACCEPT`, ≤ 50 MB); null until one is picked. */
    file: z.custom<File | null>((value) => value === null || value instanceof Blob),
    issue_date: z.string().trim(),
    expiry_date: z.string().trim(),
    /** From the row (`requires_expiry`) — not sent. */
    requires_expiry: z.boolean(),
  })
  .superRefine((values, ctx) => {
    if (!(values.file instanceof Blob)) {
      ctx.addIssue({ code: "custom", path: ["file"], message: "Choose a file to upload" });
    } else if (!isBinderUploadType(values.file)) {
      ctx.addIssue({
        code: "custom",
        path: ["file"],
        message: "Upload a PDF or a photo (JPG, PNG, WEBP or HEIC)",
      });
    } else if (values.file.size > BINDER_UPLOAD_MAX_SIZE) {
      ctx.addIssue({ code: "custom", path: ["file"], message: "The file is over 50 MB" });
    }
    if (values.requires_expiry && values.expiry_date === "") {
      ctx.addIssue({
        code: "custom",
        path: ["expiry_date"],
        message: "This document needs an expiry date",
      });
    }
    // ISO dates compare as strings.
    if (
      values.issue_date !== "" &&
      values.expiry_date !== "" &&
      values.expiry_date < values.issue_date
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["expiry_date"],
        message: "The expiry date can't be before the issue date",
      });
    }
  });

export type BinderUploadFormValues = z.infer<typeof binderUploadFormSchema>;
