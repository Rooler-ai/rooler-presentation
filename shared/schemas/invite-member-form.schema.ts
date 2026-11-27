import { z } from "zod";

import type { InvitationEmployment } from "@/shared/api/generated/models";

const MONEY = /^\d{1,9}(\.\d{1,2})?$/;
const PERCENT = /^\d{1,3}(\.\d{1,2})?$/;

const EMPLOYMENT_TYPES = ["employee", "contractor"] as const;
/** `""` = no contract with the invitation. */
const PAY_TYPES = ["", "fixed", "commission", "hybrid"] as const;

const hasSalary = (payType: string) => payType === "fixed" || payType === "hybrid";
const hasCommission = (payType: string) => payType === "commission" || payType === "hybrid";

/**
 * The invitation's optional employment block (`employment` of
 * `POST /core/members/invitations`): the person's profile (position, hire
 * date, employee or contractor) and, with a pay type, the contract created
 * active when they accept. Off (`enabled: false`) sends nothing.
 */
const inviteEmploymentSchema = z.object({
  enabled: z.boolean(),
  // The API's limit on a position (`EmployeeUpdate.job_title`, `InvitationEmployment.job_title`).
  job_title: z.string().trim().max(120, "120 characters at most"),
  hire_date: z.string().trim(),
  employment_type: z.enum(EMPLOYMENT_TYPES),
  pay_type: z.enum(PAY_TYPES),
  fixed_amount: z.string().trim(),
  commission_percent: z.string().trim(),
  /** The contract's start; empty = the hire date, else the day the person accepts. */
  start_date: z.string().trim(),
  /** Which invited company the contract is for — needed unless exactly one is invited. */
  company_uuid: z.string(),
});

export type InviteEmploymentFormValues = z.infer<typeof inviteEmploymentSchema>;

export const emptyInviteEmployment = (): InviteEmploymentFormValues => ({
  enabled: false,
  job_title: "",
  hire_date: "",
  employment_type: "employee",
  pay_type: "",
  fixed_amount: "",
  commission_percent: "",
  start_date: "",
  company_uuid: "",
});

/**
 * "Invite members" (`POST /core/members/invitations`, BAC-453): the person's
 * email, their organization role and the companies they get when they accept.
 * `company_uuids` may be empty — the invitee then joins the organization with
 * no company access until an admin grants it. The backend lower-cases the
 * email itself; trimming here only keeps a pasted address from failing.
 */
export const inviteMemberFormSchema = z
  .object({
    email: z.string().trim().min(1, "Email is required").email("Enter a valid email"),
    role_uuid: z.string().min(1, "Choose a role"),
    company_uuids: z.array(z.string()),
    employment: inviteEmploymentSchema.optional(),
  })
  .superRefine((values, ctx) => {
    const employment = values.employment;
    if (!employment?.enabled || employment.pay_type === "") return;
    const issue = (field: keyof InviteEmploymentFormValues, message: string) =>
      ctx.addIssue({ code: "custom", path: ["employment", field], message });

    if (hasSalary(employment.pay_type)) {
      if (!MONEY.test(employment.fixed_amount) || Number(employment.fixed_amount) <= 0) {
        issue("fixed_amount", "Enter the monthly amount, like 3000 or 3000.50");
      }
    }
    if (hasCommission(employment.pay_type)) {
      const percent = Number(employment.commission_percent);
      if (!PERCENT.test(employment.commission_percent) || percent <= 0 || percent > 100) {
        issue("commission_percent", "Enter a percent above 0 and up to 100");
      }
    }
    // A contract belongs to one company the person is invited to.
    if (values.company_uuids.length === 0) {
      issue("company_uuid", "Invite the person to a company first — a contract belongs to one");
    } else if (
      values.company_uuids.length > 1 &&
      !values.company_uuids.includes(employment.company_uuid)
    ) {
      issue("company_uuid", "Choose which of the invited companies pays them");
    }
  });

export type InviteMemberFormValues = z.infer<typeof inviteMemberFormSchema>;

/**
 * The `employment` object to send, or `undefined` for none. The profile fields
 * need `employee:update` and the pay fields `employee_contracts:create` (403
 * `employment_forbidden` otherwise), so each half is sent only when the viewer
 * holds its permission — and only the figures of the chosen pay type.
 */
export const inviteEmploymentToPayload = (
  values: Pick<InviteMemberFormValues, "company_uuids" | "employment">,
  can: { profile: boolean; pay: boolean },
): InvitationEmployment | undefined => {
  const employment = values.employment;
  if (!employment?.enabled) return undefined;
  const body: InvitationEmployment = {};

  if (can.profile) {
    if (employment.job_title) body.job_title = employment.job_title;
    if (employment.hire_date) body.hire_date = employment.hire_date;
    // The default (`employee`) is the backend's own — only a contractor is said.
    if (employment.employment_type === "contractor") body.employment_type = "contractor";
  }
  if (can.pay && employment.pay_type !== "") {
    body.pay_type = employment.pay_type;
    if (hasSalary(employment.pay_type)) body.fixed_amount = employment.fixed_amount;
    if (hasCommission(employment.pay_type)) {
      body.commission_percent = employment.commission_percent;
    }
    if (employment.start_date) body.start_date = employment.start_date;
    // With exactly one invited company the backend takes it by itself.
    if (values.company_uuids.length > 1) body.company_uuid = employment.company_uuid;
  }
  return Object.keys(body).length ? body : undefined;
};
