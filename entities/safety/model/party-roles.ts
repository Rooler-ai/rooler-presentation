import type { SafetyTone } from "./tone";
import { capitalize } from "@/shared/lib/format";

/**
 * The one stakeholder-role table behind both Stakeholders cards (the claim
 * page's and the incident file's): every role the party endpoints accept
 * (handoffs 07/08) in the file's select order, with the label and the
 * avatar / role-line tone it renders in. The claim page's "Add a person"
 * select picks its own subset and order from it (`PARTY_ROLE_OPTIONS` in
 * `features/safety-claim-detail/lib/claim-labels.ts`).
 */
export const PARTY_ROLES: readonly { value: string; label: string; tone: SafetyTone }[] = [
  { value: "adjuster", label: "Adjuster", tone: "info" },
  { value: "attorney", label: "Attorney", tone: "danger" },
  { value: "other_party", label: "Other party", tone: "danger" },
  { value: "claimant", label: "Claimant", tone: "info" },
  { value: "witness", label: "Witness", tone: "attention" },
  { value: "driver", label: "Driver", tone: "warning" },
  { value: "tow", label: "Tow", tone: "neutral" },
  { value: "repair_shop", label: "Repair shop", tone: "neutral" },
  { value: "salvage_buyer", label: "Salvage buyer", tone: "neutral" },
  { value: "police", label: "Police", tone: "neutral" },
  { value: "insurer", label: "Insurer", tone: "info" },
  { value: "medical_provider", label: "Medical provider", tone: "neutral" },
  { value: "file_owner", label: "File owner", tone: "neutral" },
  { value: "other", label: "Other", tone: "neutral" },
];

const ROLES_BY_VALUE = new Map(PARTY_ROLES.map((role) => [role.value, role]));

/** "repair_shop" → "Repair shop"; a role the table doesn't know is sentence-cased. */
export const partyRoleLabel = (role: string): string => {
  const known = ROLES_BY_VALUE.get(role);
  if (known) return known.label;
  const text = role.replace(/_/g, " ").trim();
  return capitalize(text);
};

/** Avatar and role-line colour of a stakeholder; unlisted roles are neutral. */
export const partyRoleTone = (role: string): SafetyTone =>
  ROLES_BY_VALUE.get(role)?.tone ?? "neutral";

/** First letters of up to two words, or "?". */
export const partyInitials = (name: string | null | undefined): string => {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  return words
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("");
};

/** The light-amber hint under the Role select. */
export const PARTY_ROLE_HINTS: Partial<Record<string, string>> = {
  attorney:
    "A lawyer’s letter usually means a lawsuit may follow: tell your insurer. Adding an attorney turns the legal hold on, so nothing about this claim is deleted.",
  adjuster:
    "An adjuster means the claim is with an insurer: the cargo policy’s deductible and notice rules apply.",
  salvage_buyer:
    "Record what the salvage sold for and when the money went to whoever is owed it (49 CFR 370.11).",
  witness: "Get a written statement while it’s fresh; it goes into the file.",
  medical_provider: "Medical records go only to the file owner and HR.",
  other_party: "Once they have a lawyer, contact them only through the lawyer or your insurer.",
};
