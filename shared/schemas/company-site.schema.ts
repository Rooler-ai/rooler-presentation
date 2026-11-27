import { z } from "zod";

import { companyUuidSchema } from "@/shared/tenancy/company-uuid-schema";

/** The site roles (`SiteRole`), in the order the form lists them. */
export const COMPANY_SITE_ROLE_VALUES = [
  "parking",
  "home_terminal",
  "shop",
  "osha_establishment",
  "office",
] as const;

/**
 * The time-zone select's "Company's time zone" choice (Radix refuses `""` as
 * an item value). On the wire it is no `timezone` on create, `null` on update.
 */
export const SITE_COMPANY_TIMEZONE = "company";

/**
 * Where the site is: a typed address (Rooler finds it on the map), exact
 * coordinates (no map lookup), or one of the organization's places (the yard
 * dispatch already uses as a stop).
 */
export type CompanySiteLocationMode = "address" | "coordinates" | "place";

const latitudeOk = (value: string) => {
  const n = Number(value);
  return value.trim() !== "" && Number.isFinite(n) && n >= -90 && n <= 90;
};
const longitudeOk = (value: string) => {
  const n = Number(value);
  return value.trim() !== "" && Number.isFinite(n) && n >= -180 && n <= 180;
};

/**
 * Administration › Sites (`/settings/sites`). Text fields are strings (`""` =
 * empty); `latitude` / `longitude` are the inputs' text; `timezone` is an IANA
 * name or `SITE_COMPANY_TIMEZONE`. `company_uuid` is asked only on create under
 * several companies. The NAICS code and the small-company exemption only mean
 * something with the `osha_establishment` role.
 */
export const companySiteFormSchema = (requireCompany: boolean) =>
  z
    .object({
      company_uuid: companyUuidSchema(requireCompany),
      name: z
        .string()
        .trim()
        .min(1, "Name the site.")
        .max(120, "Keep the name under 120 characters."),
      roles: z.array(z.enum(COMPANY_SITE_ROLE_VALUES)).min(1, "Pick at least one role."),
      location_mode: z.enum(["address", "coordinates", "place"]),
      street: z.string().trim().max(255, "Keep the street under 255 characters."),
      city: z.string().trim().max(120, "Keep the city under 120 characters."),
      state: z.string().trim().max(50, "Keep the state under 50 characters."),
      zip_code: z.string().trim().max(20, "Keep the ZIP code under 20 characters."),
      country: z
        .string()
        .trim()
        .refine(
          (value) => value === "" || /^[A-Za-z]{2}$/.test(value),
          "Use the two-letter country code.",
        ),
      latitude: z.string().trim(),
      longitude: z.string().trim(),
      place_uuid: z.string(),
      timezone: z.string().min(1).max(64),
      active: z.boolean(),
      notes: z.string().trim().max(2000, "Keep the notes under 2,000 characters."),
      naics_code: z
        .string()
        .trim()
        .refine(
          (value) => value === "" || /^\d{4,6}$/.test(value),
          "Enter a NAICS code (4 to 6 digits).",
        ),
      is_exempt_small: z.boolean(),
    })
    .superRefine((values, ctx) => {
      if (values.location_mode === "address") {
        const any = [values.street, values.city, values.state, values.zip_code].some(
          (part) => part.trim() !== "",
        );
        if (!any) {
          ctx.addIssue({ code: "custom", path: ["street"], message: "Enter the site's address." });
        }
      } else if (values.location_mode === "coordinates") {
        if (!latitudeOk(values.latitude)) {
          ctx.addIssue({
            code: "custom",
            path: ["latitude"],
            message: "Enter a latitude from -90 to 90.",
          });
        }
        if (!longitudeOk(values.longitude)) {
          ctx.addIssue({
            code: "custom",
            path: ["longitude"],
            message: "Enter a longitude from -180 to 180.",
          });
        }
      } else if (!values.place_uuid) {
        ctx.addIssue({ code: "custom", path: ["place_uuid"], message: "Pick a place." });
      }
    });

export type CompanySiteFormValues = z.infer<ReturnType<typeof companySiteFormSchema>>;
