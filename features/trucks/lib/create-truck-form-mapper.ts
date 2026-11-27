import type { TruckCreate as CreateTruckRequest } from "@/shared/api/generated/models";
import type { CreateTruckFormValues } from "@/shared/schemas";

/**
 * Where a create lands (ADR 0007): a company uuid = that company (needs
 * `truck:assign`), `null` = the organization's unassigned pool, `undefined` =
 * leave the field out — under exactly one selected company the backend
 * defaults to it. The wizard resolves this from its company field and
 * `useSingleCompanyId()`; the mapper only writes it.
 */
export type CreateCompanyTarget = string | null | undefined;

/**
 * Every optional field is omitted when the operator left it blank, rather than
 * sent as `""` / `0`. `TruckCreate` types them as `<value> | null`, and several
 * carry bounds that an empty value fails: `vin` must be exactly 17 characters
 * and `year` an integer in 1900–2100, so a blank one of those used to come back
 * as a 422 the form had no way to explain. `state` is the same story (only a
 * valid 2-letter code passes).
 *
 * No `ownership` / `fleet_manager_uuid` here: a pool create refuses them (400),
 * and the wizard never asks for them — they are set on the truck's page.
 */
export function createTruckFormValuesToRequest(
  values: CreateTruckFormValues,
  companyTarget: CreateCompanyTarget = undefined,
): CreateTruckRequest {
  const truckNumber = values.truck_number.trim();
  const make = values.make.trim();
  const model = values.model.trim();
  const vin = values.vin.trim();
  const plateNumber = values.plate_number.trim();
  const state = values.state.trim();
  const color = values.color.trim();
  const meta = values.meta.trim();

  // The schema already rejected anything outside 1900–2100, so a parsed number
  // here is sendable; a blank (or, defensively, an unparsable) year is dropped.
  const year = Number(values.year.trim());
  const hasYear = values.year.trim() !== "" && Number.isInteger(year);

  return {
    truck_number: truckNumber,
    ...(make ? { make } : {}),
    ...(model ? { model } : {}),
    ...(hasYear ? { year } : {}),
    ...(vin ? { vin } : {}),
    ...(plateNumber ? { plate_number: plateNumber } : {}),
    ...(state ? { state } : {}),
    ...(color ? { color } : {}),
    ...(meta ? { meta } : {}),
    status: values.status,
    // `undefined` is left out on purpose — JSON drops it, and "absent" means
    // "the one selected company" to the backend, which `null` (the pool) does not.
    ...(companyTarget === undefined ? {} : { company_uuid: companyTarget }),
  };
}
