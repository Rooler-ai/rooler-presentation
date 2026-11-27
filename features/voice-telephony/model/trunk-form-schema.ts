import { z } from "zod";

import { lineOwnerSchema, lineOwnerToRequest } from "./line-owner";
import type { RegisterTrunkRequest } from "./types";

export const registerTrunkSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(255),
    provider: z.string().trim().max(20).default("livekit"),
    kind: z.string().trim().max(20).default("outbound"),
    address: z.string().trim().min(3, "SIP address is required").max(255),
    /** Newline-separated E.164 numbers. */
    numbers_text: z.string().min(1, "Add at least one number"),
    auth_username: z.string().trim().default(""),
    auth_password: z.string().default(""),
    /** "Owned by": `""` = the organization, else one company (`CompanyField`). */
    company_uuid: lineOwnerSchema,
  })
  .superRefine((v, ctx) => {
    const numbers = parseNumbersText(v.numbers_text);
    if (numbers.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["numbers_text"],
        message: "Add at least one E.164 number",
      });
    }
  });

export type RegisterTrunkFormValues = z.infer<typeof registerTrunkSchema>;

export function registerTrunkDefaults(): RegisterTrunkFormValues {
  return {
    name: "",
    provider: "livekit",
    kind: "outbound",
    address: "",
    numbers_text: "",
    auth_username: "",
    auth_password: "",
    company_uuid: "",
  };
}

export function parseNumbersText(text: string): string[] {
  return text
    .split(/[\n,;]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function registerTrunkToRequest(v: RegisterTrunkFormValues): RegisterTrunkRequest {
  return {
    name: v.name.trim(),
    provider: v.provider.trim() || undefined,
    kind: v.kind.trim() || undefined,
    address: v.address.trim(),
    numbers: parseNumbersText(v.numbers_text),
    auth_username: v.auth_username.trim() || null,
    auth_password: v.auth_password ? v.auth_password : null,
    company_uuid: lineOwnerToRequest(v.company_uuid),
  };
}
