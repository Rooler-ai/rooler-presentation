import { z } from "zod";

import { optionalPhoneSchema } from "@/shared/schemas";

import type {
  CompanyCreate,
  CompanyRead,
  CompanyUpdate,
  OrganizationSummaryRead,
  OrganizationUpdate,
} from "../api/organization-api";

/** `PATCH /core/organization` accepts exactly these three fields. */
export const organizationEditSchema = z.object({
  email: z.string().email("Enter a valid email").or(z.literal("")),
  phone: optionalPhoneSchema,
  address: z.string().trim(),
});

export type OrganizationEditValues = z.infer<typeof organizationEditSchema>;

export const organizationToFormValues = (
  org: OrganizationSummaryRead | undefined,
): OrganizationEditValues => ({
  email: org?.email ?? "",
  phone: org?.phone ?? "",
  address: org?.address ?? "",
});

/**
 * This endpoint's clearing convention is `""`, NOT `null` (BAC-400 deviation:
 * an explicit `null` means "field not provided" and is ignored) — so the
 * strings go out verbatim: empty blanks the field, non-empty sets it.
 */
export const organizationFormValuesToUpdate = (
  values: OrganizationEditValues,
): OrganizationUpdate => ({
  email: values.email,
  phone: values.phone,
  address: values.address,
});

/**
 * Add/Edit company modal (Figma 3608:67631). The design's "Yard Address" line
 * is gone: the company's `yard_*` fields are deprecated — each yard became a
 * "Yard" parking site, edited in Administration › Sites. `slug` is auto-generated server-side when
 * omitted. `timezone` is IANA-validated server-side (422 with a message on a
 * bad name) and can never be cleared — the column drives the PTI/maintenance
 * beat jobs — so an empty input is simply omitted from the payload.
 */
export const companyFormSchema = z.object({
  name: z.string().trim().min(1, "Company name is required"),
  email: z.string().email("Enter a valid email").or(z.literal("")),
  phone: optionalPhoneSchema,
  website: z.string().trim(),
  timezone: z.string().trim(),
  dot_number: z.string().trim(),
  mc_number: z.string().trim(),
});

export type CompanyFormValues = z.infer<typeof companyFormSchema>;

export const emptyCompanyFormValues: CompanyFormValues = {
  name: "",
  email: "",
  phone: "",
  website: "",
  timezone: "",
  dot_number: "",
  mc_number: "",
};

export const companyToFormValues = (company: CompanyRead): CompanyFormValues => ({
  name: company.name,
  email: company.email ?? "",
  phone: company.phone ?? "",
  website: company.website ?? "",
  timezone: company.timezone ?? "",
  dot_number: company.dot_number ?? "",
  mc_number: company.mc_number ?? "",
});

const toNullable = (value: string): string | null => value || null;

/** `timezone` is NOT NULL server-side — an empty input stays out of the payload. */
const timezoneOrOmit = (values: CompanyFormValues): { timezone?: string } =>
  values.timezone ? { timezone: values.timezone } : {};

export const companyFormValuesToCreate = (
  values: CompanyFormValues,
  organizationUuid: string,
): CompanyCreate => ({
  name: values.name,
  organization_uuid: organizationUuid,
  email: toNullable(values.email),
  phone: toNullable(values.phone),
  website: toNullable(values.website),
  dot_number: toNullable(values.dot_number),
  mc_number: toNullable(values.mc_number),
  ...timezoneOrOmit(values),
});

export const companyFormValuesToUpdate = (values: CompanyFormValues): CompanyUpdate => ({
  name: values.name,
  email: toNullable(values.email),
  phone: toNullable(values.phone),
  website: toNullable(values.website),
  dot_number: toNullable(values.dot_number),
  mc_number: toNullable(values.mc_number),
  ...timezoneOrOmit(values),
});
