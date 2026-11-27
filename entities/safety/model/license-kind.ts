import type {
  LearnerPermitCreate,
  LicenseKindRead,
  LicenseKindSet,
} from "@/shared/api/generated/models";
import type { LearnerPermitFormValues, LicenseKindFormValues } from "@/shared/schemas";

export type LicenseKind = LicenseKindSet["license_kind"];
export type LicenseKindSource = LicenseKindSet["source"];

export const LICENSE_KIND_LABELS: Record<LicenseKind, string> = {
  cdl: "CDL",
  regular: "Regular license",
};

/** Where the answer comes from, as a person reads it. */
export const LICENSE_KIND_SOURCE_LABELS: Record<LicenseKindSource, string> = {
  mvr: "The MVR",
  person: "The license itself",
};

/**
 * The form's starting values: what's recorded, else the backend's
 * `suggested_kind` (from the endorsements: only a pre-fill), else nothing.
 * Never from the license class (handoff safety 14 §0).
 */
export const licenseKindFormDefaults = (
  read:
    | Pick<LicenseKindRead, "license_kind" | "license_kind_source" | "suggested_kind">
    | null
    | undefined,
): LicenseKindFormValues => ({
  licenseKind: read?.license_kind ?? read?.suggested_kind ?? "",
  source: read?.license_kind_source ?? "person",
});

/** The form → `{license_kind, source}` (the schema refused an empty kind). */
export const licenseKindFormToBody = (values: LicenseKindFormValues): LicenseKindSet => ({
  license_kind: values.licenseKind === "" ? "regular" : values.licenseKind,
  source: values.source,
});

const codes = (values: readonly string[]) => [
  ...new Set(values.map((value) => value.trim().toUpperCase()).filter(Boolean)),
];

/** The CLP form → `LearnerPermitCreate`: blanks left out, codes upper-cased and unique. */
export const learnerPermitFormToBody = (values: LearnerPermitFormValues): LearnerPermitCreate => {
  const body: LearnerPermitCreate = { expires_on: values.expiresOn };
  const number = values.permitNumber.trim();
  if (number) body.permit_number = number;
  const state = values.state.trim().toUpperCase();
  if (state) body.state = state;
  if (values.licenseClass) body.license_class = values.licenseClass;
  const endorsements = codes(values.endorsements);
  if (endorsements.length > 0) body.endorsements = endorsements;
  const restrictions = codes(values.restrictions);
  if (restrictions.length > 0) body.restrictions = restrictions;
  if (values.issuedOn) body.issued_on = values.issuedOn;
  if (values.fileUuid) body.file_uuid = values.fileUuid;
  return body;
};
