/**
 * Record ⇄ form-values mapper and Save-time diff builder for the vendor
 * detail page's edit mode — same convention as
 * `features/broker/lib/broker-edit-forms.ts`: Save only sends fields that
 * actually changed, merged into one `VendorUpdate` PATCH. The
 * `payment_terms_days` string ⇄ number coercion carries over from the
 * doomed `use-vendor-detail-view.ts`'s `normalizeFieldValue`.
 */

import type {
  EditVendorAddressFormValues,
  EditVendorBillingAddressFormValues,
  EditVendorBillingFormValues,
  EditVendorContactFormValues,
  EditVendorGeneralFormValues,
} from "@/shared/schemas";
import type { VendorRead, VendorUpdate } from "@/shared/api/generated/models";

const orNull = (value: string): string | null => (value === "" ? null : value);

/** `""` ⇄ null-ish source comparison: both empty means unchanged. */
const changed = (current: string | null | undefined, next: string) => (current ?? "") !== next;

export const isEmptyPatch = (patch: object): boolean => Object.keys(patch).length === 0;

// ── General (name, type, active status) ───────────────────────────────────

export const toVendorGeneralFormValues = (vendor: VendorRead): EditVendorGeneralFormValues => ({
  name: vendor.name ?? "",
  vendor_type: vendor.vendor_type ?? "",
  is_active: vendor.is_active,
});

export const diffVendorGeneralValues = (
  vendor: VendorRead,
  values: EditVendorGeneralFormValues,
): VendorUpdate => {
  const source = toVendorGeneralFormValues(vendor);
  const patch: VendorUpdate = {};
  if (values.name !== source.name) patch.name = values.name;
  if (changed(vendor.vendor_type, values.vendor_type)) {
    patch.vendor_type = orNull(values.vendor_type);
  }
  if (values.is_active !== source.is_active) patch.is_active = values.is_active;
  return patch;
};

// ── Contact (email / phone — the shared EntityContactCard, no website) ────

export const toVendorContactFormValues = (vendor: VendorRead): EditVendorContactFormValues => ({
  email: vendor.email ?? "",
  phone: vendor.phone ?? "",
});

export const diffVendorContactValues = (
  vendor: VendorRead,
  values: EditVendorContactFormValues,
): VendorUpdate => {
  const source = toVendorContactFormValues(vendor);
  const patch: VendorUpdate = {};
  if (values.email !== source.email) patch.email = orNull(values.email);
  if (values.phone !== source.phone) patch.phone = orNull(values.phone);
  return patch;
};

// ── Address ────────────────────────────────────────────────────────────

export const toVendorAddressFormValues = (vendor: VendorRead): EditVendorAddressFormValues => ({
  address_line1: vendor.address_line1 ?? "",
  address_line2: vendor.address_line2 ?? "",
  city: vendor.city ?? "",
  state: vendor.state ?? "",
  postal_code: vendor.postal_code ?? "",
  country: vendor.country ?? "",
});

export const diffVendorAddressValues = (
  vendor: VendorRead,
  values: EditVendorAddressFormValues,
): VendorUpdate => {
  const source = toVendorAddressFormValues(vendor);
  const patch: VendorUpdate = {};
  if (values.address_line1 !== source.address_line1) {
    patch.address_line1 = orNull(values.address_line1);
  }
  if (values.address_line2 !== source.address_line2) {
    patch.address_line2 = orNull(values.address_line2);
  }
  if (values.city !== source.city) patch.city = orNull(values.city);
  if (values.state !== source.state) patch.state = orNull(values.state);
  if (values.postal_code !== source.postal_code) patch.postal_code = orNull(values.postal_code);
  if (values.country !== source.country) patch.country = orNull(values.country);
  return patch;
};

// ── Billing address (mirrors the primary address while `same_as_address`) ─

/**
 * While `billing_same_as_address` is set the backend mirrors the primary
 * address — same display formula `VendorBillingAddressSection` (the section
 * this replaces) used, so the card's disabled fields show what the page
 * already displays rather than the (possibly stale) raw `billing_*` values.
 */
export const toVendorBillingAddressFormValues = (
  vendor: VendorRead,
): EditVendorBillingAddressFormValues => {
  const sameAsAddress = vendor.billing_same_as_address ?? false;
  return {
    same_as_address: sameAsAddress,
    address_line1: (sameAsAddress ? vendor.address_line1 : vendor.billing_address_line1) ?? "",
    address_line2: (sameAsAddress ? vendor.address_line2 : vendor.billing_address_line2) ?? "",
    city: (sameAsAddress ? vendor.city : vendor.billing_city) ?? "",
    state: (sameAsAddress ? vendor.state : vendor.billing_state) ?? "",
    postal_code: (sameAsAddress ? vendor.postal_code : vendor.billing_postal_code) ?? "",
    country: (sameAsAddress ? vendor.country : vendor.billing_country) ?? "",
  };
};

export const diffVendorBillingAddressValues = (
  vendor: VendorRead,
  values: EditVendorBillingAddressFormValues,
): VendorUpdate => {
  const source = toVendorBillingAddressFormValues(vendor);
  const patch: VendorUpdate = {};
  if (values.same_as_address !== source.same_as_address) {
    patch.billing_same_as_address = values.same_as_address;
  }
  // The address fields are disabled (read-only mirrors) whenever
  // `same_as_address` is on, so they can never actually differ from `source`
  // in that state — guarded explicitly anyway so the invariant holds even if
  // a future edit relaxes the disabled state.
  if (values.same_as_address) return patch;
  if (values.address_line1 !== source.address_line1) {
    patch.billing_address_line1 = orNull(values.address_line1);
  }
  if (values.address_line2 !== source.address_line2) {
    patch.billing_address_line2 = orNull(values.address_line2);
  }
  if (values.city !== source.city) patch.billing_city = orNull(values.city);
  if (values.state !== source.state) patch.billing_state = orNull(values.state);
  if (values.postal_code !== source.postal_code) {
    patch.billing_postal_code = orNull(values.postal_code);
  }
  if (values.country !== source.country) patch.billing_country = orNull(values.country);
  return patch;
};

// ── Billing (tax id / payment terms / payment method / notes) ────────────

export const toVendorBillingFormValues = (vendor: VendorRead): EditVendorBillingFormValues => ({
  tax_id: vendor.tax_id ?? "",
  payment_terms_days: vendor.payment_terms_days == null ? "" : String(vendor.payment_terms_days),
  payment_method: vendor.payment_method ?? "",
  notes: vendor.notes ?? "",
});

export const diffVendorBillingValues = (
  vendor: VendorRead,
  values: EditVendorBillingFormValues,
): VendorUpdate => {
  const source = toVendorBillingFormValues(vendor);
  const patch: VendorUpdate = {};
  if (values.tax_id !== source.tax_id) patch.tax_id = orNull(values.tax_id);
  if (values.payment_terms_days !== source.payment_terms_days) {
    patch.payment_terms_days =
      values.payment_terms_days === "" ? null : Number(values.payment_terms_days);
  }
  if (values.payment_method !== source.payment_method) {
    patch.payment_method = orNull(values.payment_method);
  }
  if (values.notes !== source.notes) patch.notes = orNull(values.notes);
  return patch;
};
