import type { PlaceCreate } from "@/shared/api/generated/models";
import type { CreatePlaceFormValues } from "@/shared/schemas";

/** Optional place fields are nullable — send `null`, not "", for blank inputs.
 *  `email` is validated as EmailStr on the backend, so an empty string 422s. */
const blankToNull = (value: string) => {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
};

export function createPlaceFormValuesToRequest(values: CreatePlaceFormValues): PlaceCreate {
  return {
    name: blankToNull(values.name),
    street1: blankToNull(values.street1),
    street2: blankToNull(values.street2),
    city: blankToNull(values.city),
    state: blankToNull(values.state),
    postal_code: blankToNull(values.postal_code),
    phone: blankToNull(values.phone),
    email: blankToNull(values.email),
  };
}
