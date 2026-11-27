import { brokersGetBroker } from "@/shared/api/generated/brokers/brokers";
import { contactsGetContact } from "@/shared/api/generated/contacts/contacts";
import { driversGetDriver } from "@/shared/api/generated/drivers/drivers";
import { usersGetUser } from "@/shared/api/generated/users/users";
import { vendorsGetSingleVendor } from "@/shared/api/generated/vendors/vendors";
import type { EntityType } from "@/shared/ui/entity-select";

import type { VoiceCallOwnerType } from "./trigger-call-form-schema";

/**
 * Recipient kinds the call forms support — the single trigger and the batch
 * picker. Each kind maps to:
 *  - a picker source (`EntitySelect` entity type; the batch picker always uses
 *    it, the single form's User tab uses `AssigneeSelect` for the
 *    department-scoped directory instead)
 *  - a resolver: the GET endpoint, digging out the human label and the phone
 *  - an `owner_type` string sent to the backend so the resulting call is
 *    attached to the right domain entity (also what `/voice/calls` filters on).
 */
export type RecipientType = "driver" | "user" | "vendor" | "broker" | "contact";

/** One dialable number of a recipient, labelled for the number picker. */
export interface RecipientPhone {
  label: "Primary" | "Secondary";
  number: string;
}

export interface ResolvedRecipient {
  label: string;
  /** Every number on file, primary first; empty = nothing to dial. */
  phones: RecipientPhone[];
}

export interface RecipientKindDef {
  value: RecipientType;
  label: string;
  ownerType: VoiceCallOwnerType;
  /** `EntitySelect` source for this kind (single form: unset → `AssigneeSelect`). */
  entitySelectType?: EntityType;
  /** Same source, for the batch picker where every kind is an `EntitySelect`. */
  batchEntitySelectType: EntityType;
  /** Name + numbers from the entity's own GET; empty `phones` = nothing on file. */
  resolve: (uuid: string) => Promise<ResolvedRecipient | null>;
  /** The number batches dial — always the primary (per-recipient choice lives in the single-call form only). */
  resolvePhone: (uuid: string) => Promise<string | null>;
}

/** Build the labelled list, dropping blanks; primary always first. */
export const recipientPhones = (
  primary?: string | null,
  secondary?: string | null,
): RecipientPhone[] => [
  ...(primary ? [{ label: "Primary" as const, number: primary }] : []),
  ...(secondary ? [{ label: "Secondary" as const, number: secondary }] : []),
];

/** The default number to dial — the first on file. */
export const primaryRecipientPhone = (
  recipient: ResolvedRecipient | null | undefined,
): string | null => recipient?.phones[0]?.number ?? null;

const personName = (first?: string | null, last?: string | null, fallback = "") =>
  [first, last].filter(Boolean).join(" ").trim() || fallback;

const define = (
  def: Omit<RecipientKindDef, "resolvePhone" | "batchEntitySelectType"> & {
    batchEntitySelectType?: EntityType;
  },
): RecipientKindDef => ({
  ...def,
  batchEntitySelectType: def.batchEntitySelectType ?? def.entitySelectType ?? "user",
  resolvePhone: async (uuid) => primaryRecipientPhone(await def.resolve(uuid)),
});

export const RECIPIENT_KINDS: RecipientKindDef[] = [
  define({
    value: "driver",
    label: "Driver",
    ownerType: "driver",
    entitySelectType: "driver",
    resolve: async (uuid) => {
      const d = await driversGetDriver(uuid);
      return {
        label: d.full_name || personName(d.user?.first_name, d.user?.last_name, "Driver"),
        phones: recipientPhones(d.user?.phone, d.user?.secondary_phone),
      };
    },
  }),
  define({
    value: "user",
    label: "User",
    ownerType: "user",
    // Single form: `AssigneeSelect` (department-scoped, covers drivers too).
    batchEntitySelectType: "user",
    resolve: async (uuid) => {
      const u = await usersGetUser(uuid);
      return {
        label: u.full_name || personName(u.first_name, u.last_name, "User"),
        phones: recipientPhones(u.phone, u.secondary_phone),
      };
    },
  }),
  define({
    value: "vendor",
    label: "Vendor",
    ownerType: "vendor",
    entitySelectType: "vendor",
    resolve: async (uuid) => {
      const v = await vendorsGetSingleVendor(uuid);
      return { label: v.name, phones: recipientPhones(v.phone) };
    },
  }),
  define({
    value: "broker",
    label: "Broker",
    ownerType: "broker",
    entitySelectType: "broker",
    resolve: async (uuid) => {
      const b = await brokersGetBroker(uuid);
      return { label: b.name, phones: recipientPhones(b.phone) };
    },
  }),
  define({
    value: "contact",
    label: "Contact",
    ownerType: "contact",
    entitySelectType: "contact_person",
    // `GET /core/contacts/{uuid}` answers 200 + null for a contact that is gone.
    resolve: async (uuid) => {
      const c = await contactsGetContact(uuid);
      if (!c) return null;
      const label =
        "name" in c && c.name
          ? c.name
          : personName(
              "first_name" in c ? c.first_name : null,
              "last_name" in c ? c.last_name : null,
              "Contact",
            );
      return { label, phones: recipientPhones(c.phone) };
    },
  }),
];

/**
 * Human label for every `owner_type` a call can carry — the 5 recipient kinds
 * plus the two set by detail pages (`issue`, `candidate`). Unknown / legacy
 * values (a capitalised "Driver" from before BAC-367) fall back to themselves.
 */
const OWNER_TYPE_LABELS: Record<VoiceCallOwnerType, string> = {
  driver: "Driver",
  user: "User",
  vendor: "Vendor",
  broker: "Broker",
  contact: "Contact",
  candidate: "Candidate",
  issue: "Fleet issue",
};

export function voiceCallOwnerLabel(type: string | null | undefined): string {
  if (!type) return "—";
  return OWNER_TYPE_LABELS[type.toLowerCase() as VoiceCallOwnerType] ?? type;
}

export function getRecipientKind(type: RecipientType): RecipientKindDef {
  const found = RECIPIENT_KINDS.find((k) => k.value === type);
  if (!found) throw new Error(`Unknown recipient type: ${type}`);
  return found;
}

/** Kinds the single-call form offers as tabs — Driver is reached through the User directory there. */
export const SINGLE_CALL_RECIPIENT_KINDS = RECIPIENT_KINDS.filter((k) => k.value !== "driver");
