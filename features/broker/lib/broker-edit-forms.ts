/**
 * Record ⇄ form-values mapper and Save-time diff builder for the broker
 * detail page's edit mode — same convention as the work order detail page's
 * `features/work-orders/lib/work-order-edit-forms.ts`: Save only sends
 * fields that actually changed, merged into one `BrokerUpdate` PATCH.
 */

import type {
  EditBrokerAddressFormValues,
  EditBrokerContactFormValues,
  EditBrokerGeneralFormValues,
} from "@/shared/schemas";
import type { BrokerRead, BrokerStatus, BrokerUpdate } from "@/shared/api/generated/models";

const orNull = (value: string): string | null => (value === "" ? null : value);

/** `""` ⇄ null-ish source comparison: both empty means unchanged. */
const changed = (current: string | null | undefined, next: string) => (current ?? "") !== next;

export const isEmptyPatch = (patch: object): boolean => Object.keys(patch).length === 0;

// ── General (name, MC number, status, credit score) ──────────────────────

export const toBrokerGeneralFormValues = (broker: BrokerRead): EditBrokerGeneralFormValues => ({
  name: broker.name ?? "",
  mc_number: broker.mc_number ?? "",
  status: broker.status ?? "",
  credit_score: broker.credit_score == null ? "" : String(broker.credit_score),
});

export const diffBrokerGeneralValues = (
  broker: BrokerRead,
  values: EditBrokerGeneralFormValues,
): BrokerUpdate => {
  const source = toBrokerGeneralFormValues(broker);
  const patch: BrokerUpdate = {};
  if (values.name !== source.name) patch.name = values.name;
  if (changed(broker.mc_number, values.mc_number)) patch.mc_number = orNull(values.mc_number);
  if (values.status !== "" && values.status !== source.status) {
    patch.status = values.status as BrokerStatus;
  }
  if (values.credit_score !== source.credit_score) {
    patch.credit_score = values.credit_score === "" ? null : Number(values.credit_score);
  }
  return patch;
};

// ── Contact (email / phone / website — the shared EntityContactCard) ─────

export const toBrokerContactFormValues = (broker: BrokerRead): EditBrokerContactFormValues => ({
  email: broker.email ?? "",
  phone: broker.phone ?? "",
  website_url: broker.website_url ?? "",
});

export const diffBrokerContactValues = (
  broker: BrokerRead,
  values: EditBrokerContactFormValues,
): BrokerUpdate => {
  const source = toBrokerContactFormValues(broker);
  const patch: BrokerUpdate = {};
  if (values.email !== source.email) patch.email = orNull(values.email);
  if (values.phone !== source.phone) patch.phone = orNull(values.phone);
  if (values.website_url !== source.website_url) patch.website_url = orNull(values.website_url);
  return patch;
};

// ── Address (full_address is server-computed — always read-only) ────────

export const toBrokerAddressFormValues = (broker: BrokerRead): EditBrokerAddressFormValues => ({
  address_line1: broker.address_line1 ?? "",
  address_line2: broker.address_line2 ?? "",
  city: broker.city ?? "",
  state: broker.state ?? "",
  postal_code: broker.postal_code ?? "",
});

export const diffBrokerAddressValues = (
  broker: BrokerRead,
  values: EditBrokerAddressFormValues,
): BrokerUpdate => {
  const source = toBrokerAddressFormValues(broker);
  const patch: BrokerUpdate = {};
  if (values.address_line1 !== source.address_line1) {
    patch.address_line1 = orNull(values.address_line1);
  }
  if (values.address_line2 !== source.address_line2) {
    patch.address_line2 = orNull(values.address_line2);
  }
  if (values.city !== source.city) patch.city = orNull(values.city);
  if (values.state !== source.state) patch.state = orNull(values.state);
  if (values.postal_code !== source.postal_code) patch.postal_code = orNull(values.postal_code);
  return patch;
};
