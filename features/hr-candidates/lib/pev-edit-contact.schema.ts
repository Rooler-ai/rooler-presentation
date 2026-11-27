import { z } from "zod";

import type { PevRequestRead, PevRequestUpdate } from "@/shared/api/generated/models";

/** An optional text the backend caps (`PevRequestUpdate`); "" = cleared. */
const optionalText = (max: number, message: string) => z.string().trim().max(max, message);

/**
 * "Edit contact details" — `PATCH /hr/hiring-cases/{case}/pev/{pev}`
 * (`PevRequestUpdate`, its limits). The employer keeps a name; every contact
 * field may be cleared. Phone and fax are only trimmed: a number the
 * application stored in its own shape must not block saving another field.
 * `dot_testing_inquiry` stays out of this form — the backend refuses it (409)
 * once the response is in, and it rewires the drug and alcohol source.
 */
export const pevEditContactSchema = z.object({
  employer_name: z
    .string()
    .trim()
    .min(1, "Enter the employer’s name.")
    .max(255, "Keep the name under 255 characters."),
  contact_name: optionalText(255, "Keep the name under 255 characters."),
  contact_email: z
    .string()
    .trim()
    .max(255, "Keep the email under 255 characters.")
    .refine((s) => s === "" || z.string().email().safeParse(s).success, {
      message: "That email address doesn't look right.",
    }),
  contact_phone: optionalText(30, "Keep the phone under 30 characters."),
  contact_fax: optionalText(30, "Keep the fax under 30 characters."),
  note: optionalText(2000, "Keep the note under 2000 characters."),
});

export type PevEditContactInput = z.input<typeof pevEditContactSchema>;
export type PevEditContactValues = z.output<typeof pevEditContactSchema>;
type Field = keyof PevEditContactValues;

const FIELDS: readonly Field[] = [
  "employer_name",
  "contact_name",
  "contact_email",
  "contact_phone",
  "contact_fax",
  "note",
];

/** The form prefilled from the request ("" for what it doesn't have). */
export const pevEditContactDefaults = (request: PevRequestRead): PevEditContactInput => ({
  employer_name: request.employer_name ?? "",
  contact_name: request.contact_name ?? "",
  contact_email: request.contact_email ?? "",
  contact_phone: request.contact_phone ?? "",
  contact_fax: request.contact_fax ?? "",
  note: request.note ?? "",
});

/**
 * The PATCH body: only the fields the user changed (RHF's `dirtyFields`), a
 * cleared one as `null` — the backend refuses "" for an email. Empty when
 * nothing changed.
 */
export const toPevRequestUpdate = (
  values: PevEditContactValues,
  dirty: Partial<Record<Field, boolean | undefined>>,
): PevRequestUpdate => {
  const body: PevRequestUpdate = {};
  for (const field of FIELDS) {
    if (!dirty[field]) continue;
    body[field] = values[field] || null;
  }
  return body;
};

/**
 * Changing the email of a request already out sends it again to the new
 * address with a new link, and the old link stops working (the backend's
 * `update_request`, only for a `sent` request whose email changed).
 */
export const pevEmailChangeResends = (request: PevRequestRead) => request.status === "sent";
