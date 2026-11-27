"use client";

import { TagControl } from "@/entities/tag";
import type { DriverRead } from "@/shared/api/generated/models";
import { formatDate, titleCase } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { DetailSideCard, DetailSideCardRow, OutlineStatusBadge } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import RatingComponent from "@/shared/ui/rating";

import { EMPLOYMENT_STATUS_OPTIONS } from "../../../lib/driver-detail-view";

/**
 * "Personal Details" sidebar card (Figma 1389:104148) — the driver's identity
 * fields with an inline-editable rating and the tags control.
 */
export function DriverPersonalDetailsCard({ driver }: { driver: DriverRead }) {
  const canUpdate = useCan(PERMISSIONS.DRIVER_UPDATE);
  const employment = EMPLOYMENT_STATUS_OPTIONS.find(
    (option) => option.value === driver.employment_status,
  );

  return (
    <DetailSideCard
      title="Personal Details"
      action={
        employment ? (
          <OutlineStatusBadge label={employment.label} className={employment.color} />
        ) : null
      }
    >
      <DetailSideCardRow label="First name :">{driver.user.first_name || "---"}</DetailSideCardRow>
      <DetailSideCardRow label="Last name :">{driver.user.last_name || "---"}</DetailSideCardRow>
      <DetailSideCardRow label="Birth date :">
        {driver.user.date_of_birth ? formatDate(driver.user.date_of_birth) : "---"}
      </DetailSideCardRow>
      <DetailSideCardRow label="Gender :">
        {driver.gender ? titleCase(driver.gender) : "---"}
      </DetailSideCardRow>
      <DetailSideCardRow label="Marital status :">
        {driver.marital_status ? titleCase(driver.marital_status) : "---"}
      </DetailSideCardRow>
      <DetailSideCardRow label="Local driver :">
        {driver.local_driver ? "Yes" : "No"}
      </DetailSideCardRow>
      <DetailSideCardRow label="Phone :">{driver.user.phone || "---"}</DetailSideCardRow>
      <DetailSideCardRow label="Secondary phone :">
        {driver.user.secondary_phone || "---"}
      </DetailSideCardRow>
      <DetailSideCardRow label="Email :">
        <span className="block truncate">{driver.user.email || "---"}</span>
      </DetailSideCardRow>
      <DetailSideCardRow label="Address :">
        <span className="block truncate" title={driver.full_home_address ?? undefined}>
          {driver.full_home_address || "---"}
        </span>
      </DetailSideCardRow>
      {/* Display only — the stars are set from the page's edit mode. */}
      <DetailSideCardRow label="Rating :">
        <RatingComponent value={driver.rating ?? 0} disabled />
      </DetailSideCardRow>
      <DetailSideCardRow label="Tags:" className="items-start">
        <TagControl ownerType="drivers" ownerUuid={driver.uuid} disabled={!canUpdate} />
      </DetailSideCardRow>
    </DetailSideCard>
  );
}

/** The card's rows, in order — the skeleton's labels. */
const PERSONAL_LABELS = [
  "First name :",
  "Last name :",
  "Birth date :",
  "Gender :",
  "Marital status :",
  "Local driver :",
  "Phone :",
  "Secondary phone :",
  "Email :",
  "Address :",
  "Rating :",
  "Tags:",
];

/** The card while the driver loads: its title and labels, a bar for every value. */
export function DriverPersonalDetailsCardSkeleton() {
  return (
    <DetailSideCard title="Personal Details">
      {PERSONAL_LABELS.map((label) => (
        <DetailSideCardRow key={label} label={label}>
          <Skeleton className="h-4 w-28" aria-hidden />
        </DetailSideCardRow>
      ))}
    </DetailSideCard>
  );
}
