import { z } from "zod";

/**
 * File one of a truck's or trailer's other files into a document slot (`POST
 * /{trucks|trailers}/{uuid}/document-slots/{slot_code}/assign`). The slot is
 * required; both dates are optional ISO `YYYY-MM-DD` strings ("" = not given):
 * left out (and none on record) the server reads them from the file, typed
 * they're kept as typed. The expiry can't be before the issue date.
 */
export const documentAssignFormSchema = z
  .object({
    slot_code: z.string().trim(),
    issued_on: z.string().trim(),
    expires_on: z.string().trim(),
  })
  .superRefine((values, ctx) => {
    if (values.slot_code === "") {
      ctx.addIssue({ code: "custom", path: ["slot_code"], message: "Choose a slot" });
    }
    // ISO dates compare as strings.
    if (
      values.issued_on !== "" &&
      values.expires_on !== "" &&
      values.expires_on < values.issued_on
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["expires_on"],
        message: "The expiry date can't be before the issue date",
      });
    }
  });

export type DocumentAssignFormValues = z.infer<typeof documentAssignFormSchema>;
