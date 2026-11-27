"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";

import { ScopedLink } from "@/shared/ui";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import {
  IconArrowNarrowRight,
  IconEdit02,
  IconMail02,
  IconPhone,
  IconPlus,
  IconTruck01,
} from "@/shared/ui/icons";
import { QueryFilterError } from "@/shared/ui/query-filters";

import type { OrganizationCompanySummary } from "../api/organization-api";
import { useOrganizationQuery } from "../hooks/use-organization-query";
import { CompanyFormDialog } from "./company-form-dialog";
import { OrganizationEditDialog } from "./organization-edit-dialog";
import {
  BillingPlanPill,
  CompanyLogoAvatar,
  CompanyStatusPill,
  OrgInfoRow,
  orgChipClass,
  useIsOrgAdmin,
  useIsOrgOwner,
} from "./org-primitives";

/**
 * The trucks list narrowed to the organization's unassigned pool — the backend's
 * `in_pool` filter, in the `?filters=` JSON the list reads; `ScopedLink` keeps
 * the selection next to it.
 */
const POOL_TRUCKS_HREF = `/fleet/trucks?filters=${encodeURIComponent(
  JSON.stringify({ in_pool: { $eq: true } }),
)}`;

const CompanyRow = ({ company, href }: { company: OrganizationCompanySummary; href: string }) => (
  <div className="flex items-center justify-between gap-3 rounded-[10px] border border-line bg-surface-secondary px-4 py-3">
    <div className="flex min-w-0 items-center gap-2">
      <CompanyLogoAvatar name={company.name} logoUrl={company.logo_url} />
      <span className="truncate text-base leading-6 font-medium text-label">{company.name}</span>
    </div>
    {/* The contact chips may shrink and truncate; only the status pill and
        the arrow stay rigid — an extreme squeeze must not push them out. */}
    <div className="flex min-w-0 shrink items-center gap-1.5">
      {/* Assigned to the company right now — a truck moved to the pool drops off. */}
      <span
        className={cn(orgChipClass, "min-w-20")}
        title="Trucks currently assigned"
        aria-label={`${company.truck_count} trucks currently assigned`}
      >
        <IconTruck01 className="size-4 text-label-secondary" aria-hidden />
        {company.truck_count}
      </span>
      {company.email ? (
        <span className={cn(orgChipClass, "hidden min-w-0 shrink xl:flex")}>
          <IconMail02 className="size-4 shrink-0 text-label-secondary" aria-hidden />
          <span className="truncate">{company.email}</span>
        </span>
      ) : null}
      {company.phone ? (
        <span className={cn(orgChipClass, "hidden min-w-0 shrink lg:flex")}>
          <IconPhone className="size-4 shrink-0 text-label-secondary" aria-hidden />
          <span className="truncate">{company.phone}</span>
        </span>
      ) : null}
      <CompanyStatusPill isActive={company.is_active} />
      <Button
        asChild
        variant="outline"
        size="icon"
        className="size-9 rounded-[10px]"
        aria-label={`Open ${company.name}`}
      >
        <ScopedLink href={href} prefetch={false}>
          <IconArrowNarrowRight className="size-4" aria-hidden />
        </ScopedLink>
      </Button>
    </div>
  </div>
);

/**
 * The Organization card (Figma 3606:65692): org identity + contact rows and
 * the companies list.
 */
export const OrganizationSection = () => {
  const {
    data: organization,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useOrganizationQuery();
  const isOrgAdmin = useIsOrgAdmin();
  const isOrgOwner = useIsOrgOwner();
  const [editOpen, setEditOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center py-16">
        <Loader2 className="size-5 animate-spin text-label-tertiary" aria-label="Loading" />
      </div>
    );
  }

  if (isError || !organization) {
    return (
      <QueryFilterError
        isError
        error={error}
        fallback="Failed to load the organization"
        onRetry={() => void refetch()}
        isRetrying={isFetching}
      />
    );
  }

  const companies = organization.companies ?? [];

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface px-4 pt-3 pb-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="truncate text-lg leading-6 font-semibold text-label">{organization.name}</h2>
        <div className="flex items-center gap-2">
          {organization.billing_plan?.name ? (
            <BillingPlanPill name={organization.billing_plan.name} />
          ) : null}
          {isOrgAdmin ? (
            <Button
              variant="outline"
              className="h-9 rounded-[10px] gap-1.5 px-3"
              onClick={() => setEditOpen(true)}
            >
              <IconEdit02 className="size-4" aria-hidden />
              Edit
            </Button>
          ) : null}
        </div>
      </div>

      <div className="border-t border-dashed border-line" />

      <div className="flex flex-col gap-1.5">
        {/* Per caller ACCESS, not per selection: the same number under any `?company=`. */}
        <OrgInfoRow label="Trucks :">
          {organization.truck_count}{" "}
          <span className="text-label-secondary">across your companies, incl. pool</span>
        </OrgInfoRow>
        {/* Zero pool trucks is a real state — "0", never a dash. */}
        <OrgInfoRow label="Pool trucks :">
          <ScopedLink href={POOL_TRUCKS_HREF} className="hover:text-primary hover:underline">
            {organization.pool_truck_count ?? 0}
          </ScopedLink>
        </OrgInfoRow>
        <OrgInfoRow label="Email :">{organization.email || "—"}</OrgInfoRow>
        <OrgInfoRow label="Phone number :">{organization.phone || "—"}</OrgInfoRow>
        <OrgInfoRow label="Location :">{organization.address || "—"}</OrgInfoRow>
      </div>

      <div className="border-t border-dashed border-line" />

      <div className="flex items-center justify-between gap-2">
        <h3 className="text-lg leading-6 font-semibold text-label">Companies</h3>
        {isOrgOwner ? (
          <Button
            variant="outline"
            className="h-9 rounded-[10px] gap-1.5 px-3 text-primary hover:text-primary"
            onClick={() => setAddOpen(true)}
          >
            <IconPlus className="size-4" aria-hidden />
            Add company
          </Button>
        ) : null}
      </div>

      <div className="flex flex-col gap-2">
        {companies.length ? (
          companies.map((company) => (
            <CompanyRow
              key={company.uuid}
              company={company}
              href={`/company-settings/organizations/${company.uuid}`}
            />
          ))
        ) : (
          <p className="py-6 text-center text-sm font-medium text-label-secondary">
            No companies in this organization yet.
          </p>
        )}
      </div>

      <OrganizationEditDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        organization={organization}
      />
      <CompanyFormDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        organizationUuid={organization.uuid}
      />
    </div>
  );
};
