import { z } from "zod";

// Deep: the barrel pulls the UI into vitest graphs.
import { SOP_ATTACHMENT_KINDS, type SopAttachmentKind, type SopDetail } from "@/entities/sop/model";

/** A version holds up to 30 attachments (backend handoff 22). */
export const SOP_MAX_ATTACHMENTS = 30;

/** The next version's working set is what the cap counts. */
export const canAddSopAttachment = (sop: Pick<SopDetail, "pending_attachments">): boolean =>
  (sop.pending_attachments?.length ?? 0) < SOP_MAX_ATTACHMENTS;

/** Slides, a PDF and a video are uploaded files; a link is an address. */
export const sopAttachmentTakesFile = (kind: SopAttachmentKind): boolean => kind !== "link";

export const addSopAttachmentFormSchema = z
  .object({
    kind: z.enum(SOP_ATTACHMENT_KINDS as [SopAttachmentKind, ...SopAttachmentKind[]]),
    title: z
      .string()
      .trim()
      .min(1, "Give it a title.")
      .max(255, "Keep the title under 255 characters."),
    url: z.string().trim(),
    /** The company whose files keep an uploaded file (`CompanyField`; empty = the one selected). */
    company_uuid: z.string(),
  })
  .superRefine((values, ctx) => {
    if (values.kind === "link" && !/^https:\/\/\S+$/i.test(values.url)) {
      ctx.addIssue({ code: "custom", path: ["url"], message: "A link starts with https://." });
    }
  });
export type AddSopAttachmentFormValues = z.infer<typeof addSopAttachmentFormSchema>;

export const addSopAttachmentFormDefaults = (): AddSopAttachmentFormValues => ({
  kind: "pdf",
  title: "",
  url: "",
  company_uuid: "",
});
