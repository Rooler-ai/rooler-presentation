import { z } from "zod";

/**
 * Dates of a file in a document slot — typed with an upload (`POST
 * /trucks/{uuid}/document-slots`, where leaving both out lets the server read
 * them from the file), on assign, and in "Update dates": optional ISO
 * `YYYY-MM-DD` strings ("" = not given). `requires_expiry` makes the expiry
 * required — set it from the slot where the route demands one (assign); an
 * upload and "Update dates" pass false. The server checks the same rule (422) and its
 * sentence wins if they drift.
 */
export const documentSlotDatesFormSchema = z
  .object({
    issued_on: z.string().trim(),
    expires_on: z.string().trim(),
    /** From the slot (`requires_expiry`) — not sent. */
    requires_expiry: z.boolean(),
  })
  .superRefine((values, ctx) => {
    if (values.requires_expiry && values.expires_on === "") {
      ctx.addIssue({
        code: "custom",
        path: ["expires_on"],
        message: "This document needs an expiry date",
      });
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

export type DocumentSlotDatesFormValues = z.infer<typeof documentSlotDatesFormSchema>;
