"use client";

import { useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";

import { ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconArrowNarrowLeft, IconEdit02 } from "@/shared/ui/icons";
import { QueryFilterError } from "@/shared/ui/query-filters";

import type { CompanyRead } from "../api/organization-api";
import { useOrganizationCompanyQuery, useOrganizationQuery } from "../hooks/use-organization-query";
import { CompanyFormDialog } from "./company-form-dialog";
import { CompanyLogoAvatar, CompanyStatusPill, OrgInfoRow, useIsOrgAdmin } from "./org-primitives";

/** `website` values arrive bare ("refactor.rooler.ai") — links need a scheme. */
const websiteHref = (website: string): string =>
  /^https?:\/\//i.test(website) ? website : `https://${website}`;

/**
 * Company detail (Figma 3608:66655): back-navigation header, read-only info
 * rows and the Documents block. Documents ride on the shared file manager —
 * the backend registered `owner_type: "companies"` (2026-09-05) with the
 * system folders Authority Documents / Insurance / Contracts / Other, so the
 * mock's driver-doc taxonomy (SSN Card, CDL…) was a placeholder.
 *
 * `renderDocuments` is a slot: the documents block is a widget
 * (`EntityDocumentsTab`), and FSD forbids a feature importing a widget — the
 * route page composes the two.
 */
export const CompanyDetailSection = ({
  companyUuid,
  renderDocuments,
}: {
  companyUuid: string;
  renderDocuments?: (company: CompanyRead) => ReactNode;
}) => {
  const isOrgAdmin = useIsOrgAdmin();
  const [editOpen, setEditOpen] = useState(false);

  const {
    data: company,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useOrganizationCompanyQuery(companyUuid);
  // truck_count lives only on the org summary's embedded companies: the trucks
  // currently assigned — a truck moved to the pool drops off this count.
  const { data: organization } = useOrganizationQuery();
  const summary = organization?.companies?.find((entry) => entry.uuid === companyUuid);

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center py-16">
        <Loader2 className="size-5 animate-spin text-label-tertiary" aria-label="Loading" />
      </div>
    );
  }

  if (isError || !company) {
    return (
      <QueryFilterError
        isError
        error={error}
        fallback="Failed to load the company"
        onRetry={() => void refetch()}
        isRetrying={isFetching}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface px-4 pt-3 pb-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            {/* A Link, not router.back(): on a deep link / refresh there is
                no in-app history entry to pop. */}
            <Button
              asChild
              variant="outline"
              size="icon"
              className="size-9 rounded-full"
              aria-label="Back to the organization"
            >
              <ScopedLink href="/company-settings/organizations" prefetch={false}>
                <IconArrowNarrowLeft className="size-4" aria-hidden />
              </ScopedLink>
            </Button>
            <span className="flex min-w-0 items-center gap-2 rounded-full border border-line py-0.5 pr-3 pl-0.5">
              <CompanyLogoAvatar name={company.name} logoUrl={company.logo_url} />
              <span className="truncate text-lg leading-6 font-semibold text-label">
                {company.name}
              </span>
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <CompanyStatusPill isActive={company.is_active} />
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
          {/* truck_count lives on the org summary — placeholder until it
              resolves so the row doesn't pop in and shift the list. */}
          <OrgInfoRow label="Assigned trucks :">{summary ? summary.truck_count : "—"}</OrgInfoRow>
          <OrgInfoRow label="Email :">{company.email || "—"}</OrgInfoRow>
          <OrgInfoRow label="Phone number :">{company.phone || "—"}</OrgInfoRow>
          <OrgInfoRow label="Time zone :">{company.timezone || "—"}</OrgInfoRow>
          <OrgInfoRow label="Website :">
            {company.website ? (
              <a
                href={websiteHref(company.website)}
                target="_blank"
                rel="noreferrer"
                className="text-primary underline underline-offset-2"
              >
                {company.website}
              </a>
            ) : (
              "—"
            )}
          </OrgInfoRow>
          <OrgInfoRow label="MC Number :">{company.mc_number || "—"}</OrgInfoRow>
          <OrgInfoRow label="DOT Number :">{company.dot_number || "—"}</OrgInfoRow>
          <OrgInfoRow label="Sites :">
            <ScopedLink
              href="/company-settings/sites"
              prefetch={false}
              className="text-primary underline underline-offset-2"
            >
              Yards, terminals and shops
            </ScopedLink>
          </OrgInfoRow>
        </div>

        {renderDocuments ? (
          <>
            <div className="border-t border-dashed border-line" />
            {renderDocuments(company)}
          </>
        ) : null}
      </div>

      <CompanyFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        organizationUuid={company.organization_uuid}
        company={company}
      />
    </div>
  );
};
