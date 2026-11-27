/**
 * Vendors API — the SINGLE isolation point for the generated client.
 *
 * The backend moved vendors from `/api/v1/accounting/vendors` to the top-level
 * `vendors` tag (`vendors*` fns). If it moves again, regenerate the client and
 * update ONLY the import block + the call bodies below — nothing else in the app
 * imports the generated vendor fns.
 */
import {
  vendorsGetVendors,
  vendorsGetSingleVendor,
  vendorsCreateNewVendor,
  vendorsUpdateExistingVendor,
  vendorsDeleteExistingVendor,
} from "@/shared/api/generated/vendors/vendors";
import type {
  VendorsGetVendorsParams,
  VendorCreate,
  PageVendorSummary,
  VendorRead,
  VendorUpdate,
} from "@/shared/api/generated/models";

/** Location-agnostic params type so the rest of the app never imports the generated name. */
export type VendorsListParams = VendorsGetVendorsParams;

async function listVendors(params?: VendorsListParams): Promise<PageVendorSummary> {
  return vendorsGetVendors(params);
}

async function getVendorDetail(uuid: string): Promise<VendorRead> {
  return vendorsGetSingleVendor(uuid);
}

async function createVendor(data: VendorCreate): Promise<VendorRead> {
  return vendorsCreateNewVendor(data);
}

async function updateVendor(uuid: string, data: VendorUpdate): Promise<VendorRead> {
  return vendorsUpdateExistingVendor(uuid, data);
}

async function deleteVendor(uuid: string): Promise<void> {
  return vendorsDeleteExistingVendor(uuid);
}

export const vendorsApi = {
  listVendors,
  getVendorDetail,
  createVendor,
  updateVendor,
  deleteVendor,
};
