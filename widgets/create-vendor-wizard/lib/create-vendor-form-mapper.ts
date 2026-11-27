import type { VendorCreate } from "@/shared/api/generated/models";
import type { CreateVendorFormValues } from "@/shared/schemas";

/** Maps validated form values to the create payload; drops empty strings, coerces terms to a number. */
export function createVendorFormValuesToRequest(values: CreateVendorFormValues): VendorCreate {
  const payload: Record<string, unknown> = {
    name: values.name.trim(),
    billing_same_as_address: values.billing_same_as_address,
    create_login: values.create_login,
  };

  const optionalStringFields: (keyof CreateVendorFormValues)[] = [
    "vendor_type",
    "email",
    "phone",
    "address_line1",
    "address_line2",
    "city",
    "state",
    "postal_code",
    "country",
    "tax_id",
    "payment_method",
    "notes",
    // billing fields only matter when not mirroring the primary address
    ...(values.billing_same_as_address
      ? []
      : ([
          "billing_address_line1",
          "billing_address_line2",
          "billing_city",
          "billing_state",
          "billing_postal_code",
          "billing_country",
        ] as (keyof CreateVendorFormValues)[])),
    // Login-only fields — meaningless (and unvalidated) unless create_login is on.
    ...(values.create_login
      ? (["first_name", "last_name"] as (keyof CreateVendorFormValues)[])
      : []),
  ];
  for (const field of optionalStringFields) {
    const value = values[field];
    if (typeof value === "string" && value.trim()) payload[field] = value.trim();
  }

  if (values.create_login && values.password?.trim()) {
    payload.password = values.password.trim();
  }

  if (values.payment_terms_days && values.payment_terms_days.trim()) {
    const n = Number(values.payment_terms_days);
    if (Number.isFinite(n)) payload.payment_terms_days = n;
  }

  return payload as unknown as VendorCreate;
}
