import type { SiteRead, SiteRole } from "@/entities/site";
import type { SiteCreate, SiteUpdate } from "@/shared/api/generated/models";
import {
  COMPANY_SITE_ROLE_VALUES,
  SITE_COMPANY_TIMEZONE,
  type CompanySiteFormValues,
  type CompanySiteLocationMode,
} from "@/shared/schemas";

/** The default NAICS code the backend gives an OSHA establishment (long-distance general freight). */
export const SITE_DEFAULT_NAICS = "484121";

/** Shown when Rooler couldn't place the address on the map — a warning, never a block. */
export const NO_COORDINATES_MESSAGE =
  "We couldn't find this address on the map. Check it, or enter the coordinates.";

type AddressField = "street" | "city" | "state" | "zip_code" | "country";
const ADDRESS_FIELDS: readonly AddressField[] = ["street", "city", "state", "zip_code", "country"];

const UPPER_FIELDS: ReadonlySet<AddressField> = new Set(["state", "country"]);
const normalizeAddress = (field: AddressField, value: string): string => {
  const trimmed = value.trim();
  return UPPER_FIELDS.has(field) ? trimmed.toUpperCase() : trimmed;
};

/** The roles in the standard order, without duplicates. */
const orderedRoles = (roles: readonly SiteRole[]): SiteRole[] =>
  COMPANY_SITE_ROLE_VALUES.filter((role) => roles.includes(role));

const sameRoles = (a: readonly SiteRole[], b: readonly SiteRole[]) =>
  orderedRoles(a).join(",") === orderedRoles(b).join(",");

/** The NAICS code and the small-company exemption only mean something with this role. */
export const isOshaSelected = (roles: readonly SiteRole[]) => roles.includes("osha_establishment");

const coordinateText = (value: number | null | undefined) =>
  value === null || value === undefined ? "" : String(value);

/** Where an existing site's location starts in the form: its address, else its coordinates. */
const initialMode = (site: SiteRead | null): CompanySiteLocationMode => {
  if (!site) return "address";
  const hasAddress = [site.street, site.city, site.state, site.zip_code].some(Boolean);
  if (!hasAddress && site.latitude != null && site.longitude != null) return "coordinates";
  return "address";
};

/** A site (or none, for create) → the form. */
export const siteToFormValues = (
  site: SiteRead | null,
  companyUuid = "",
): CompanySiteFormValues => ({
  company_uuid: companyUuid,
  name: site?.name ?? "",
  roles: site ? orderedRoles(site.roles) : [],
  location_mode: initialMode(site),
  street: site?.street ?? "",
  city: site?.city ?? "",
  state: site?.state ?? "",
  zip_code: site?.zip_code ?? "",
  country: site ? (site.country ?? "") : "US",
  latitude: coordinateText(site?.latitude),
  longitude: coordinateText(site?.longitude),
  place_uuid: "",
  timezone: site?.timezone || SITE_COMPANY_TIMEZONE,
  active: site?.active ?? true,
  notes: site?.notes ?? "",
  naics_code: site?.naics_code ?? "",
  is_exempt_small: site?.is_exempt_small ?? false,
});

/**
 * `POST` body (without `company_uuid`, which `withCompanyUuid` adds). Only the
 * chosen location is sent: the address (Rooler finds it on the map), exact
 * coordinates, or an existing place. Empty fields and the company's time zone
 * are left out; the NAICS code and the exemption only with the OSHA role.
 */
export const siteFormValuesToCreate = (values: CompanySiteFormValues): SiteCreate => {
  const body: SiteCreate = {
    name: values.name.trim(),
    roles: orderedRoles(values.roles),
    active: values.active,
  };
  if (values.location_mode === "address") {
    for (const field of ADDRESS_FIELDS) {
      const value = normalizeAddress(field, values[field]);
      if (value) body[field] = value;
    }
  } else if (values.location_mode === "coordinates") {
    body.latitude = Number(values.latitude);
    body.longitude = Number(values.longitude);
  } else {
    body.place_uuid = values.place_uuid;
  }
  if (values.timezone !== SITE_COMPANY_TIMEZONE) body.timezone = values.timezone;
  const notes = values.notes.trim();
  if (notes) body.notes = notes;
  if (isOshaSelected(values.roles)) {
    const naics = values.naics_code.trim();
    if (naics) body.naics_code = naics;
    body.is_exempt_small = values.is_exempt_small;
  }
  return body;
};

/**
 * `PATCH` body: only what changed; `{}` = nothing to save. A cleared address
 * field, time zone or note is sent as `null` (the backend clears it). Address
 * fields edit the site's place; coordinates go together; picking another
 * place sends `place_uuid`. The NAICS code can't be cleared (the backend keeps
 * its default) and, like the exemption, is sent only with the OSHA role.
 */
export const siteFormValuesToUpdate = (
  values: CompanySiteFormValues,
  site: SiteRead,
): SiteUpdate => {
  const loaded = siteToFormValues(site);
  const body: SiteUpdate = {};
  const name = values.name.trim();
  if (name !== loaded.name.trim()) body.name = name;
  if (!sameRoles(values.roles, loaded.roles)) body.roles = orderedRoles(values.roles);

  if (values.location_mode === "address") {
    for (const field of ADDRESS_FIELDS) {
      const next = normalizeAddress(field, values[field]);
      if (next === normalizeAddress(field, loaded[field])) continue;
      body[field] = next === "" ? null : next;
    }
  } else if (values.location_mode === "coordinates") {
    const latitude = Number(values.latitude);
    const longitude = Number(values.longitude);
    if (latitude !== site.latitude || longitude !== site.longitude) {
      body.latitude = latitude;
      body.longitude = longitude;
    }
  } else if (values.place_uuid && values.place_uuid !== site.place_uuid) {
    body.place_uuid = values.place_uuid;
  }

  if (values.timezone !== loaded.timezone) {
    body.timezone = values.timezone === SITE_COMPANY_TIMEZONE ? null : values.timezone;
  }
  if (values.active !== loaded.active) body.active = values.active;
  const notes = values.notes.trim();
  if (notes !== loaded.notes.trim()) body.notes = notes === "" ? null : notes;

  if (isOshaSelected(values.roles)) {
    const naics = values.naics_code.trim();
    if (naics && naics !== loaded.naics_code.trim()) body.naics_code = naics;
    if (values.is_exempt_small !== loaded.is_exempt_small) {
      body.is_exempt_small = values.is_exempt_small;
    }
  }
  return body;
};
