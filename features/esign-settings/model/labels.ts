import { capitalize } from "@/shared/lib/format";

/**
 * Label tables of the Settings tab (docs/guides/esign/handoff.md › Documents
 * and packages, › Template fields). Values are the backend's codes; labels are
 * what staff read.
 */

const humanise = (code: string) => {
  const text = code.replace(/_/g, " ").trim();
  return text ? capitalize(text) : code;
};

/** The kinds a package built from documents takes (`POST /esign/templates/packages`). */
export const ESIGN_PACKAGE_KINDS = ["package", "first_day", "other"] as const;
export type EsignPackageKind = (typeof ESIGN_PACKAGE_KINDS)[number];

export const ESIGN_PACKAGE_KIND_OPTIONS: ReadonlyArray<{ value: EsignPackageKind; label: string }> =
  [
    { value: "package", label: "Package" },
    { value: "first_day", label: "First day" },
    { value: "other", label: "Other" },
  ];

/** Every template kind, for labelling the list (old mapped templates may be `orientation_ack`). */
const TEMPLATE_KIND_LABELS: Record<string, string> = {
  package: "Package",
  first_day: "First day",
  orientation_ack: "Orientation acknowledgment",
  other: "Other",
};

export const esignTemplateKindLabel = (kind: string) =>
  TEMPLATE_KIND_LABELS[kind] ?? humanise(kind);

/** Hiring's position codes — the only ones the owning module uses today. */
export const ESIGN_POSITION_TYPE_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "company_driver", label: "Company driver" },
  { value: "owner_operator", label: "Owner-operator" },
  { value: "lease_operator", label: "Lease operator" },
];

export const esignPositionTypeLabel = (code: string) =>
  ESIGN_POSITION_TYPE_OPTIONS.find((option) => option.value === code)?.label ?? humanise(code);

/** "Company driver, Owner-operator"; empty means any position. */
export const esignPositionTypesLabel = (codes: readonly string[]) =>
  codes.length ? codes.map(esignPositionTypeLabel).join(", ") : "Any position";

/** Select value of `send_on: null` (Radix Select can't hold null or ""). */
export const SEND_WITH_PACKAGE = "with_package";

export const ESIGN_SEND_ON_OPTIONS = [
  { value: SEND_WITH_PACKAGE, label: "With the package" },
  { value: "start_date", label: "On the start date" },
] as const;
export type EsignSendOnValue = (typeof ESIGN_SEND_ON_OPTIONS)[number]["value"];

export type EsignFormSourceTone = "gray" | "blue" | "violet";

/** A document's source pill: typed in Rooler, an imported PDF, or an official IRS form. */
export function esignFormSourceMeta(source: string): { label: string; tone: EsignFormSourceTone } {
  switch (source) {
    case "typed":
      return { label: "Typed", tone: "gray" };
    case "pdf":
      return { label: "Imported PDF", tone: "blue" };
    case "irs":
      // Figma 6452:121528 draws it blue, as an imported PDF.
      return { label: "IRS form", tone: "blue" };
    default:
      return { label: humanise(source), tone: "gray" };
  }
}

/** "3 parts to fill in" / "1 part to fill in"; null when there are none. */
export const esignBlanksLabel = (blanks: number) =>
  blanks > 0 ? `${blanks} ${blanks === 1 ? "part" : "parts"} to fill in` : null;

export const ESIGN_STARTER_DRAFT_LABEL = "Starter draft: have your attorney review it";
export const ESIGN_NEEDS_FIELDS_LABEL = "Place the signature";
export const ESIGN_UPDATE_AVAILABLE_LABEL = "Rooler has an update";
export const ESIGN_BLANKS_WARNING = "Fill in the [[bracketed]] parts before it can be sent.";
/** Why an imported PDF with no signature placed can't be picked for a package. */
export const ESIGN_NEEDS_FIELDS_REASON = "Place the driver's signature on it first";
