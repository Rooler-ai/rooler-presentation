import type { TrailerCreate as CreateTrailerRequest } from "@/shared/api/generated/models";
import type { CreateTrailerFormValues } from "@/shared/schemas";

/**
 * Where a create lands (ADR 0007): a company uuid = that company (needs
 * `trailer:assign`), `null` = the organization's unassigned pool, `undefined`
 * = leave the field out — under exactly one selected company the backend
 * defaults to it. The wizard resolves this; the mapper only writes it.
 */
export type CreateCompanyTarget = string | null | undefined;

/**
 * Every optional field is omitted when the operator left it blank, rather than
 * sent as `""` / `0`. `TrailerCreate` types them as `<value> | null`, and
 * several carry bounds that an empty value fails: `year` must be an integer in
 * 1900–2100, so a blank one used to be sent as `0` and come back as a 422 the
 * form had no way to explain. `state` is the same story (only a valid 2-letter
 * code passes), as is `vin` (exactly 17 characters).
 */
export function createTrailerFormValuesToRequest(
  values: CreateTrailerFormValues,
  companyTarget: CreateCompanyTarget = undefined,
): CreateTrailerRequest {
  const trailerNumber = values.trailer_number.trim();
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
    trailer_number: trailerNumber,
    ...(make ? { make } : {}),
    ...(model ? { model } : {}),
    ...(hasYear ? { year } : {}),
    ...(vin ? { vin } : {}),
    ...(plateNumber ? { plate_number: plateNumber } : {}),
    ...(state ? { state } : {}),
    ...(color ? { color } : {}),
    ...(meta ? { meta } : {}),
    status: values.status,
    // `undefined` is left out on purpose — "absent" means "the one selected
    // company" to the backend, which `null` (the pool) does not.
    ...(companyTarget === undefined ? {} : { company_uuid: companyTarget }),
  };
}
