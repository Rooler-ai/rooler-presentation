import { z } from "zod";

/** The editor's header: the document's name and its rule (e.g. "49 CFR 376.12"). */
export const esignFormHeaderSchema = z.object({
  name: z.string().trim().min(1, "Name the document.").max(255, "At most 255 characters."),
  rule: z.string().trim().max(255, "At most 255 characters."),
});

export type EsignFormHeaderValues = z.infer<typeof esignFormHeaderSchema>;

/** The Insert menu's popover for a driver / carrier text, number or checkbox field. */
export const esignFieldOptionsSchema = z.object({
  label: z.string().trim().max(120, "At most 120 characters."),
  required: z.boolean(),
  size: z.enum(["small", "medium", "large", "full"]).nullable(),
});

export type EsignFieldOptionsValues = z.infer<typeof esignFieldOptionsSchema>;
