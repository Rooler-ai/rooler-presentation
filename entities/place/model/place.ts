import type { PlaceRead as ApiPlace } from "@/shared/api/generated/models";

export interface PlaceRow {
  id: string;
  name: string;
  street1: string;
  street2: string;
  city: string;
  state: string;
  postalCode: string;
  phone: string;
  email: string;
  contact: string;
}

export function mapApiPlaceToRow(place: ApiPlace): PlaceRow {
  return {
    id: place.uuid,
    name: place.name ?? "",
    street1: place.street1 ?? "",
    street2: place.street2 ?? "",
    city: place.city ?? "",
    state: place.state ?? "",
    postalCode: place.postal_code ?? "",
    phone: place.phone ?? "",
    email: place.email ?? "",
    contact: place.contact_info ?? "",
  };
}
