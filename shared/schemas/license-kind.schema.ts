import { z } from "zod";

/**
 * "Is the driver's license a CDL or a regular one?" (`PUT /safety/drivers/{uuid}/license-kind`
 * and the compliance board's `set_license_kind` command, handoff safety 14 §0). Never filled from
 * the class alone (some states issue non-commercial Class A and B licenses); `""` until picked.
 */
export const licenseKindFormSchema = z.object({
  licenseKind: z
    .enum(["cdl", "regular", ""])
    .refine((value) => value !== "", "Choose CDL or regular license."),
  source: z.enum(["mvr", "person"]),
});

export type LicenseKindFormValues = z.input<typeof licenseKindFormSchema>;

/** `LearnerPermitCreate`: up to 10 endorsements / restrictions, a 60-character number. */
export const LEARNER_PERMIT_CODES_MAX = 10;
export const LEARNER_PERMIT_NUMBER_MAX = 60;

const codesSchema = z
  .array(z.string())
  .max(LEARNER_PERMIT_CODES_MAX, `Keep at most ${LEARNER_PERMIT_CODES_MAX}.`);

/**
 * A commercial learner's permit (`POST /safety/drivers/{uuid}/learner-permits`). Only the expiry
 * is required; dates are ISO `yyyy-mm-dd` (`""` = unset), the state a 2-letter code or `""`, the
 * class A / B / C or `""`, `fileUuid` the uploaded scan (`purpose: learner_permit`) or `null`.
 */
export const learnerPermitFormSchema = z
  .object({
    permitNumber: z
      .string()
      .max(LEARNER_PERMIT_NUMBER_MAX, `At most ${LEARNER_PERMIT_NUMBER_MAX} characters.`),
    state: z.string().refine((value) => value.trim() === "" || /^[A-Za-z]{2}$/.test(value.trim()), {
      message: "A 2-letter state code, like TX.",
    }),
    licenseClass: z.enum(["A", "B", "C", ""]),
    endorsements: codesSchema,
    restrictions: codesSchema,
    issuedOn: z.string(),
    expiresOn: z.string().min(1, "Enter the permit's expiry date."),
    fileUuid: z.string().nullable(),
  })
  .refine(
    (values) => !values.issuedOn || !values.expiresOn || values.expiresOn >= values.issuedOn,
    { path: ["expiresOn"], message: "The permit expires before it was issued." },
  );

export type LearnerPermitFormValues = z.infer<typeof learnerPermitFormSchema>;

export const LEARNER_PERMIT_FORM_DEFAULTS: LearnerPermitFormValues = {
  permitNumber: "",
  state: "",
  licenseClass: "",
  endorsements: [],
  restrictions: [],
  issuedOn: "",
  expiresOn: "",
  fileUuid: null,
};
