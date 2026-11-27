import { z } from "zod";

import type { RoleDetail } from "@/shared/api/generated/models";

export const roleFormSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100, "Max 100 characters"),
  description: z.string().trim().max(500, "Max 500 characters").optional(),
  /** Permission name strings from the closed catalog. */
  permissions: z.array(z.string()),
});

export type RoleFormValues = z.infer<typeof roleFormSchema>;

export const emptyRoleFormValues: RoleFormValues = {
  name: "",
  description: "",
  permissions: [],
};

export const roleDetailToFormValues = (role: RoleDetail): RoleFormValues => ({
  name: role.name,
  description: role.description ?? "",
  permissions: role.permissions ?? [],
});
