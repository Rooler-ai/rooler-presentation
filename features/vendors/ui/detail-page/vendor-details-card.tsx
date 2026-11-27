"use client";

import { formatVendorType } from "@/entities/vendor";
import type { VendorRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/format";
import { DetailSideCard, DetailSideCardRow, OutlineStatusBadge } from "@/shared/ui";

/** The Figma rail renders an unset value as `---`, not an em dash. */
const DASH = "---";

const dash = (value: string | null | undefined) => (value?.trim() ? value : DASH);

const ACTIVE_STATUS = { label: "Active", textClassName: "text-accent-green" };
const INACTIVE_STATUS = { label: "Inactive", textClassName: "text-label-secondary" };

/**
 * "Vendor details" card of the detail page's right rail (Figma 4065:89298):
 * the record's classification and contact, with the status repeated as the
 * card's trailing pill. It replaces the old General and Contact cards of the
 * Main tab. `user_uuid` (App-linked — the organization user behind an
 * owner-operator's login) is a backend relationship, so it is shown here and
 * has no field in `VendorDetailsEditPanel`.
 */
export function VendorDetailsCard({ vendor }: { vendor: VendorRead }) {
  const status = vendor.is_active ? ACTIVE_STATUS : INACTIVE_STATUS;

  return (
    <DetailSideCard
      title="Vendor details"
      action={
        <OutlineStatusBadge label={status.label} className={cn("px-3", status.textClassName)} />
      }
    >
      <DetailSideCardRow label="Type :">
        {vendor.vendor_type ? formatVendorType(vendor.vendor_type) : DASH}
      </DetailSideCardRow>
      <DetailSideCardRow label="Status :">{status.label}</DetailSideCardRow>
      <DetailSideCardRow label="App-linked :">{vendor.user_uuid ? "Yes" : "No"}</DetailSideCardRow>
      <DetailSideCardRow label="Created :">{formatDate(vendor.created_at)}</DetailSideCardRow>
      <DetailSideCardRow label="Email :">
        <span className="block truncate" title={vendor.email ?? undefined}>
          {dash(vendor.email)}
        </span>
      </DetailSideCardRow>
      <DetailSideCardRow label="Phone :">{dash(vendor.phone)}</DetailSideCardRow>
      <DetailSideCardRow label="Updated :">{formatDate(vendor.updated_at)}</DetailSideCardRow>
    </DetailSideCard>
  );
}
