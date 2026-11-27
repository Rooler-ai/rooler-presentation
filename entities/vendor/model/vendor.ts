import type { AppEntitiesSchemasVendorVendorSummary as VendorSummary } from "@/shared/api/generated/models";

export interface VendorRow {
  id: string;
  name: string;
  vendorType: string | null;
  email: string;
  phone: string;
  isActive: boolean;
  /** Vendor is linked to an organization user (`user_uuid`, e.g. an owner-operator with the mobile app). */
  appLinked: boolean;
  createdAt: string;
  updatedAt: string;
}

export function mapApiVendorToRow(vendor: VendorSummary): VendorRow {
  return {
    id: vendor.uuid,
    name: vendor.name,
    vendorType: vendor.vendor_type ?? null,
    email: vendor.email ?? "",
    phone: vendor.phone ?? "",
    isActive: vendor.is_active,
    appLinked: Boolean(vendor.user_uuid),
    createdAt: vendor.created_at,
    updatedAt: vendor.updated_at,
  };
}
