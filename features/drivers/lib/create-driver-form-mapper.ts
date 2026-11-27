import type { DriverCreate as CreateDriverRequest } from "@/shared/api/generated/models";
import type { CreateDriverFormValues } from "@/shared/schemas";

/**
 * Where a create lands (ADR 0007): a company uuid = hired into that company
 * (needs `driver:assign`), `null` = the organization's unassigned pool,
 * `undefined` = leave the field out — under exactly one selected company the
 * backend defaults to it. The wizard resolves this; the mapper only writes it.
 */
export type CreateCompanyTarget = string | null | undefined;

/** Empty optional text means "not provided" — the API models that as `null`. */
const orNull = (value: string): string | null => {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
};

/**
 * "Personal details" (wizard step 1) → `DriverCreate`.
 *
 * `is_primary` is the default the old create dialog sent; the truck / trailer /
 * dispatcher assignment moves to the Contract step, which patches the driver
 * once it exists (a pool driver has no company to hold equipment at, so the
 * wizard skips that step for one).
 */
export function createDriverFormValuesToRequest(
  values: CreateDriverFormValues,
  companyTarget: CreateCompanyTarget = undefined,
): CreateDriverRequest {
  const password = values.password.trim();

  return {
    email: values.email.trim(),
    first_name: values.first_name.trim(),
    last_name: values.last_name.trim(),
    date_of_birth: orNull(values.date_of_birth),
    phone: orNull(values.phone),
    secondary_phone: orNull(values.secondary_phone),
    /* OMITTED, not `""`, when the operator left it blank: the endpoint
       auto-generates a login only for an absent `password`, and an empty string
       is a value — it would either 422 or set a password nobody can use. */
    ...(password ? { password } : {}),
    driver_status: values.driver_status,
    is_primary: true,
    home_address_line1: orNull(values.home_address_line1),
    home_address_line2: orNull(values.home_address_line2),
    home_city: orNull(values.home_city),
    home_state: orNull(values.home_state),
    // `undefined` is left out on purpose — "absent" means "the one selected
    // company" to the backend, which `null` (the pool) does not.
    ...(companyTarget === undefined ? {} : { company_uuid: companyTarget }),
  };
}
