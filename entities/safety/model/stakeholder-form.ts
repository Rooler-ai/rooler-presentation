import { z } from "zod";

/**
 * The Stakeholders form's checks — the backend's 422 sentences, which both
 * party endpoints (claim and incident file) agree on. The slice-specific
 * fields carry no checks of their own; the card resolves the Radix select
 * sentinels to nulls before handing values to `onSave`.
 */
export const stakeholderPartySchema = z
  .object({
    role: z.string().min(1, "Choose a role."),
    name: z.string(),
    organization: z.string(),
    phoneOrEmail: z.string(),
    reference: z.string(),
    representsPartyUuid: z.string(),
    claimUuid: z.string(),
  })
  .refine((v) => v.name.trim() !== "" || v.organization.trim() !== "", {
    path: ["name"],
    message: "Enter a name or a company.",
  });

export type StakeholderFormValues = z.infer<typeof stakeholderPartySchema>;
