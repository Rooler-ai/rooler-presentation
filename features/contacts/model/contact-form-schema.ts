import { z } from "zod";

import { optionalPhoneSchema } from "@/shared/schemas";
import { companyUuidSchema, withCompanyUuid } from "@/shared/tenancy";

import type {
  OrgContactCreate,
  OrgContactUpdate,
  PersonContactCreate,
  PersonContactUpdate,
} from "@/shared/api/generated/models";

import { isOrgContact, type ContactRead } from "./types";

/**
 * Single form model covering both contact kinds. Kind-specific requirements
 * (org needs a name, person needs a first name) are enforced in `superRefine`
 * so the one form can create either variant.
 */
export const contactFormSchema = z
  .object({
    kind: z.enum(["person", "org"]),
    // person
    first_name: z.string().max(255).optional(),
    last_name: z.string().max(255).optional(),
    company_name: z.string().max(255).optional(),
    job_title: z.string().max(255).optional(),
    // org
    name: z.string().max(255).optional(),
    org_type: z.string().max(255).optional(),
    // shared
    email: z.union([z.string().email(), z.literal("")]).optional(),
    phone: optionalPhoneSchema,
    website: z.string().max(255).optional(),
    city: z.string().max(255).optional(),
    state: z.string().max(255).optional(),
    is_active: z.boolean(),
    // person, create only: the company a standalone person contact belongs to
    // (`CompanyField`; required by the drawer under several companies).
    // Organization contacts are org-owned and take none.
    company_uuid: companyUuidSchema(false),
  })
  .superRefine((values, ctx) => {
    if (values.kind === "org" && !values.name?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["name"],
        message: "Organization name is required.",
      });
    }
    if (values.kind === "person" && !values.first_name?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["first_name"],
        message: "First name is required.",
      });
    }
  });

export type ContactFormValues = z.infer<typeof contactFormSchema>;

export function defaultContactFormValues(kind: "person" | "org" = "person"): ContactFormValues {
  return {
    kind,
    first_name: "",
    last_name: "",
    company_name: "",
    job_title: "",
    name: "",
    org_type: "",
    email: "",
    phone: "",
    website: "",
    city: "",
    state: "",
    is_active: true,
    company_uuid: "",
  };
}

/** Prefill the form from an existing contact (for edit mode). */
export function contactToFormValues(contact: ContactRead): ContactFormValues {
  const org = isOrgContact(contact);
  const person = org ? null : contact;
  return {
    kind: org ? "org" : "person",
    first_name: person?.first_name ?? "",
    last_name: person?.last_name ?? "",
    company_name: person?.company_name ?? "",
    job_title: person?.job_title ?? "",
    name: org ? contact.name : "",
    org_type: org ? (contact.org_type ?? "") : "",
    email: contact.email ?? "",
    phone: contact.phone ?? "",
    website: contact.website ?? "",
    city: contact.city ?? "",
    state: contact.state ?? "",
    is_active: contact.is_active !== false,
    // Read-only on edit (`PersonContactUpdate` has no company).
    company_uuid: person?.company?.uuid ?? "",
  };
}

/** Empty strings → omitted; the API treats absent optional fields as null. */
const clean = (value: string | undefined): string | undefined => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
};

/**
 * Map form values to the POST body matching the selected kind. A standalone
 * person contact carries `company_uuid` when it is not the page's one company
 * (`singleCompanyId` = `useSingleCompanyId()`; the backend defaults to that
 * one and requires the field under several). An organization contact never
 * does — it is org-owned.
 */
export function contactFormValuesToCreate(
  values: ContactFormValues,
  singleCompanyId: string | null,
): PersonContactCreate | OrgContactCreate {
  const shared = {
    email: clean(values.email),
    phone: clean(values.phone),
    website: clean(values.website),
    city: clean(values.city),
    state: clean(values.state),
    is_active: values.is_active,
  };

  if (values.kind === "org") {
    return {
      kind: "org",
      name: values.name!.trim(),
      org_type: clean(values.org_type),
      ...shared,
    } satisfies OrgContactCreate;
  }

  const person = {
    kind: "person",
    first_name: clean(values.first_name),
    last_name: clean(values.last_name),
    company_name: clean(values.company_name),
    job_title: clean(values.job_title),
    ...shared,
  } satisfies PersonContactCreate;
  return withCompanyUuid(person, values.company_uuid, singleCompanyId);
}

/** Empty strings → null so an edit can clear a previously-set field. */
const nullable = (value: string | undefined): string | null => value?.trim() || null;

/**
 * Map form values to the PATCH body. `kind` is fixed on update, so it comes
 * from the edited record rather than the form toggle.
 */
export function contactFormValuesToUpdate(
  values: ContactFormValues,
): PersonContactUpdate | OrgContactUpdate {
  const shared = {
    email: nullable(values.email),
    phone: nullable(values.phone),
    website: nullable(values.website),
    city: nullable(values.city),
    state: nullable(values.state),
    is_active: values.is_active,
  };

  if (values.kind === "org") {
    return {
      kind: "org",
      name: values.name!.trim(),
      org_type: nullable(values.org_type),
      ...shared,
    } satisfies OrgContactUpdate;
  }

  return {
    kind: "person",
    first_name: nullable(values.first_name),
    last_name: nullable(values.last_name),
    company_name: nullable(values.company_name),
    job_title: nullable(values.job_title),
    ...shared,
  } satisfies PersonContactUpdate;
}
