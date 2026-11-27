import {
  placesGetPlaces,
  placesGetPlace,
  placesCreateNewPlace,
  placesUpdateExistingPlace,
} from "@/shared/api/generated/places/places";
import type {
  PlaceCreate,
  PagePlaceRead,
  PlaceRead,
  PlaceUpdate,
} from "@/shared/api/generated/models";

export interface PlaceFilters {
  name?: string;
  city?: string;
  state?: string;
  postal_code?: string;
  phone?: string;
  email?: string;
}

export interface PlacesListParams {
  search?: string;
  sort_by?: "created_at" | "name" | "city" | "state" | "postal_code" | "updated_at";
  sort_dir?: "asc" | "desc";
  page?: number;
  limit?: number;
  filter?: PlaceFilters;
  /** Unified server-side filters JSON (from query-config driven UI). */
  filters?: string | null;
  /** Unified sort clauses ("field:dir,field2:dir"), same engine as `filters`. */
  sort?: string | null;
}

function flattenParams(params?: PlacesListParams): Record<string, unknown> {
  if (!params) return {};
  const out: Record<string, unknown> = {};
  if (params.search) out.search = params.search;
  if (params.sort_by) out.sort_by = params.sort_by;
  if (params.sort_dir) out.sort_dir = params.sort_dir;
  if (params.page) out.page = params.page;
  if (params.limit) out.limit = params.limit;
  if (params.filters) out.filters = params.filters;
  if (params.sort) out.sort = params.sort;
  if (params.filter) {
    for (const [k, v] of Object.entries(params.filter)) {
      if (v !== undefined && v !== null) out[`filter[${k}]`] = v;
    }
  }
  return out;
}

async function listPlaces(params?: PlacesListParams): Promise<PagePlaceRead> {
  return placesGetPlaces(flattenParams(params) as never);
}

async function getPlaceDetail(uuid: string): Promise<PlaceRead> {
  return placesGetPlace(uuid);
}

async function createPlace(data: PlaceCreate): Promise<PlaceRead> {
  return placesCreateNewPlace(data);
}

async function updatePlace(uuid: string, data: PlaceUpdate): Promise<PlaceRead> {
  return placesUpdateExistingPlace(uuid, data);
}

export const placeApi = {
  listPlaces,
  getPlaceDetail,
  createPlace,
  updatePlace,
};

export { listPlaces, getPlaceDetail, createPlace, updatePlace };
