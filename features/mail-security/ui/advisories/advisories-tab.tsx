"use client";

import { useState } from "react";

import { useAdvisoriesQuery } from "@/entities/mail-security";
import type { MailSecurityAdvisoryRead } from "@/shared/api/generated/models";
import { useDebouncedValue } from "@/shared/hooks";
import { formatDate } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { InfiniteScrollSentinel, ScopedLink, SearchField } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback, ReportingBoundary } from "@/shared/ui/error-boundary";
import { IconChevronRight } from "@/shared/ui/icons";
import { SettingsSection } from "@/shared/ui/settings-page";

import { cyberDefenseAdvisoryHref } from "../../model/tabs";
import { AdvisorySeverityBadge, AdvisoryVectorChip, advisoryScopeLabel } from "./advisory-badges";
import { ManageAdvisoriesSection } from "./manage-advisories-section";

function AdvisoryRow({ advisory }: { advisory: MailSecurityAdvisoryRead }) {
  return (
    <ScopedLink
      href={cyberDefenseAdvisoryHref(advisory.slug)}
      className="group flex items-center gap-3 px-3 py-3 outline-none hover:bg-surface-secondary focus-visible:bg-surface-secondary"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="min-w-0 text-sm leading-5 font-medium text-label group-hover:text-primary">
            {advisory.title}
          </span>
          <AdvisorySeverityBadge severity={advisory.severity} />
          <AdvisoryVectorChip vector={advisory.attack_vector} />
        </div>
        <p className="line-clamp-2 text-sm leading-5 text-label-secondary">{advisory.summary}</p>
        <p className="text-xs leading-4 text-label-tertiary">
          {advisoryScopeLabel(advisory.scope)} · {formatDate(advisory.published_at)}
        </p>
      </div>
      <IconChevronRight aria-hidden className="size-5 shrink-0 text-label-tertiary" />
    </ScopedLink>
  );
}

function AdvisoriesListSection() {
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim());
  const list = useAdvisoriesQuery(search ? { search } : {});

  return (
    <SettingsSection
      id="mail-security-advisories"
      title="Security advisories"
      description="Scams and attacks going around, from Rooler and from your organization. Newest first."
      action={
        <SearchField
          value={searchInput}
          onChange={setSearchInput}
          placeholder="Search advisories"
          aria-label="Search advisories"
          className="w-56"
        />
      }
    >
      {list.isLoading ? (
        <div className="flex flex-col gap-2 p-3" aria-busy>
          <Skeleton className="h-16 rounded-xl" />
          <Skeleton className="h-16 rounded-xl" />
          <Skeleton className="h-16 rounded-xl" />
        </div>
      ) : list.isError ? (
        <div className="p-3">
          <CompactErrorFallback
            message="Couldn't load the advisories."
            onRetry={() => void list.refetch()}
          />
        </div>
      ) : list.rows.length === 0 ? (
        <p className="px-3 py-2.5 text-sm leading-5 text-label-secondary">
          {search ? "No advisories match your search." : "No advisories yet."}
        </p>
      ) : (
        <>
          {list.rows.map((advisory) => (
            <AdvisoryRow key={advisory.uuid} advisory={advisory} />
          ))}
          {list.hasNextPage ? (
            <InfiniteScrollSentinel
              onVisible={() => void list.fetchNextPage()}
              disabled={list.isFetchingNextPage}
              resetKey={list.rows.length}
            />
          ) : null}
        </>
      )}
    </SettingsSection>
  );
}

/**
 * Cyber defense › Advisories: the published advisories (Rooler's and
 * the organization's, any member) and, with `mail_security:manage`, the
 * organization's own in every status.
 */
export function AdvisoriesTab() {
  const canManage = useCan(PERMISSIONS.MAIL_SECURITY_MANAGE);
  return (
    <div className="flex flex-col gap-3">
      <AdvisoriesListSection />
      {canManage ? (
        <ReportingBoundary name="mail-security-manage-advisories" variant="compact">
          <ManageAdvisoriesSection />
        </ReportingBoundary>
      ) : null}
    </div>
  );
}
