import { z } from "zod";

/**
 * §36 close-out forms of a roadside inspection
 * (`docs/guides/fleet/02-truck-inspections-repairs.md`): signing the repairs
 * (`POST …/certify-repairs`) and, once signed, the state return — answering
 * whether the state asks for the signed report back (`PUT
 * /safety/settings/report-return-policies/{state}`) and emailing it
 * (`POST …/return-to-state`). The messages follow the backend's own, so the
 * form and the server say the same thing.
 */

export const CERTIFY_SIGNER_TITLE_MAX = 120;
export const STATE_RETURN_EMAIL_MAX = 255;
/** `ReturnPolicyUpsert.agency_name` (`max_length=120`). */
export const STATE_RETURN_AGENCY_NAME_MAX = 120;

const isEmail = (value: string) => z.email().safeParse(value).success;

export const inspectionCertifyFormSchema = z.object({
  signer_user_uuid: z.string().trim().min(1, "Choose who signs the report."),
  signer_title: z
    .string()
    .trim()
    .min(1, "Enter the signer's title.")
    .max(CERTIFY_SIGNER_TITLE_MAX, `Keep the title to ${CERTIFY_SIGNER_TITLE_MAX} characters.`),
  certify: z.boolean().refine((value) => value, "Tick the box to certify the repairs."),
});

export type InspectionCertifyFormValues = z.infer<typeof inspectionCertifyFormSchema>;

/**
 * "Does {State} want the signed report back?" — `asks` needs the agency's
 * email, since the report can't be sent without one; the agency name is a
 * label for people. `""` = not answered yet.
 */
export const stateReturnPolicyFormSchema = z
  .object({
    policy: z.enum(["", "asks", "does_not_ask"]),
    agency_email: z.string().trim().max(STATE_RETURN_EMAIL_MAX, "The email address is too long."),
    agency_name: z
      .string()
      .trim()
      .max(
        STATE_RETURN_AGENCY_NAME_MAX,
        `Keep the agency name to ${STATE_RETURN_AGENCY_NAME_MAX} characters.`,
      ),
  })
  .superRefine((values, ctx) => {
    if (values.policy === "") {
      ctx.addIssue({
        code: "custom",
        path: ["policy"],
        message: "Choose whether the state asks for it back.",
      });
      return;
    }
    if (values.policy !== "asks") return;
    if (values.agency_email === "") {
      ctx.addIssue({
        code: "custom",
        path: ["agency_email"],
        message: "Enter the agency's email address.",
      });
    } else if (!isEmail(values.agency_email)) {
      ctx.addIssue({
        code: "custom",
        path: ["agency_email"],
        message: "Enter a valid email address for the agency.",
      });
    }
  });

export type StateReturnPolicyFormValues = z.infer<typeof stateReturnPolicyFormSchema>;

/** "Send the signed report to {State}" — the address it goes to (prefilled, editable). */
export const stateReturnSendFormSchema = z.object({
  to: z
    .string()
    .trim()
    .min(1, "Enter the agency's email address.")
    .max(STATE_RETURN_EMAIL_MAX, "The email address is too long.")
    // Blank is the `min` message alone.
    .refine((value) => value === "" || isEmail(value), "Enter a valid email address."),
});

export type StateReturnSendFormValues = z.infer<typeof stateReturnSendFormSchema>;
