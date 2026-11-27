"use client";

import { useEffect } from "react";

import {
  SOP_LIBRARY_PATH,
  SOP_LANGUAGE_RE,
  SOP_READ_LANGUAGE_PARAM,
  SOP_REGULATORY_KIND_LABELS,
  SopStatusPill,
  sopVersionLabel,
  toSopRegulatoryKind,
  useSopQuery,
} from "@/entities/sop";
import { useUrlParam } from "@/shared/hooks";
import { useBreadcrumbLabel } from "@/shared/hooks/use-breadcrumb-label";
import { useRecordTab } from "@/shared/hooks/use-record-tab";
import { isNotFoundError } from "@/shared/lib";
import {
  DetailPageHeader,
  PageHeaderTabs,
  PageHeaderTabsSkeleton,
  ReportingBoundary,
  ScopedLink,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";

import { SopHeaderActions } from "./sop-header-actions";
import { SOP_DETAIL_TABS, SOP_DETAIL_TAB_VALUES, sopDetailTabsFor } from "./sop-detail-tabs";
import { SopAcknowledgmentsTab } from "./sop-acknowledgments-tab";
import { SopAudienceTab } from "./sop-audience-tab";
import { SopDutiesTab } from "./sop-duties-tab";
import { SopHistoryTab } from "./sop-history-tab";
import { SopReadTab } from "./sop-read-tab";

/** The body under the header: 4px of the secondary background, then one white panel. */
function Body({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface-secondary pt-1">
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-surface p-4 md:p-6">
        {children}
      </div>
    </div>
  );
}

function Problem({ title, description }: { title: string; description: string }) {
  return (
    <div className="m-4 flex flex-col items-start gap-3 rounded-lg border border-dashed border-line p-8">
      <p className="text-base font-medium text-label">{title}</p>
      <p className="text-sm text-label-secondary">{description}</p>
      <Button asChild variant="outline" className="h-9 rounded-[10px] border-line shadow-none">
        <ScopedLink href={SOP_LIBRARY_PATH}>Back to the SOP library</ScopedLink>
      </Button>
    </div>
  );
}

/**
 * One SOP (`GET /core/sops/{uuid}`): the page header — title, status pill,
 * owning department, version in effect — with its tabs (Read · History ·
 * Audience · Acknowledgments · Duties, `?tab=`, Audience and Acknowledgments as the read allows; the
 * Acknowledgments tab counts who owes it) and the actions the read allows; the tab's panel below. SOPs
 * belong to the organization's departments, so a 404 is a missing SOP, not
 * one outside the company selection. The reader's language is `?lang=`
 * (backend handoff 22): the page is read in it, the SOP's own language
 * leaves the param out. A Part 382 SOP says so in the header. The Read and
 * History tabs draw their own two-column body; the others sit in one white
 * panel.
 */
export function SopDetailPage({ sopUuid }: { sopUuid: string }) {
  const { activeTab: requestedTab, tabHref } = useRecordTab(SOP_DETAIL_TAB_VALUES, "read");
  const [langParam, setLangParam] = useUrlParam(SOP_READ_LANGUAGE_PARAM, { method: "replace" });
  const language = langParam && SOP_LANGUAGE_RE.test(langParam) ? langParam : null;
  const { data: sop, isLoading, isError, error, refetch } = useSopQuery(sopUuid, language);
  useBreadcrumbLabel(sopUuid, sop?.title ?? null);

  // `?lang=` naming the SOP's own language (a typed URL): the plain read is that language.
  const sourceLanguage = sop?.source_language;
  useEffect(() => {
    if (language && sourceLanguage && language === sourceLanguage) setLangParam(null);
  }, [language, setLangParam, sourceLanguage]);

  if (isLoading) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <DetailPageHeader
          title="SOP"
          backHref={SOP_LIBRARY_PATH}
          tabs={<PageHeaderTabsSkeleton count={SOP_DETAIL_TABS.length} />}
        >
          <Skeleton className="h-9 w-24 rounded-[10px]" />
        </DetailPageHeader>
        <Body>
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-3">
            <Skeleton className="h-6 w-1/2 rounded-md" />
            <Skeleton className="h-40 rounded-xl" />
          </div>
        </Body>
      </div>
    );
  }

  if (isError && isNotFoundError(error)) {
    return (
      <Problem
        title="SOP not found"
        description="It may have been removed, or it is not one you can read."
      />
    );
  }

  if (isError || !sop) {
    return (
      <div className="m-4 flex flex-col items-start gap-3 rounded-lg border border-dashed border-line p-8">
        <p className="text-sm text-label-secondary">This SOP could not be loaded.</p>
        <div className="flex gap-2">
          <Button variant="outline" className="h-9 rounded-[10px]" onClick={() => void refetch()}>
            Try again
          </Button>
          <Button asChild variant="outline" className="h-9 rounded-[10px]">
            <ScopedLink href={SOP_LIBRARY_PATH}>Back to the SOP library</ScopedLink>
          </Button>
        </div>
      </div>
    );
  }

  const visibleTabs = sopDetailTabsFor(sop);
  // A tab this reader doesn't see (a deep link to `?tab=acknowledgments`) reads as Read.
  const activeTab = visibleTabs.some((tab) => tab.value === requestedTab) ? requestedTab : "read";
  const owedCount = sop.ack_counts?.owed ?? 0;
  const overdueCount = sop.ack_counts?.overdue ?? 0;

  const tabs = (
    <PageHeaderTabs
      label="SOP sections"
      tabs={visibleTabs.map((tab) => ({
        href: tabHref(tab.value),
        label: tab.label,
        icon: tab.icon,
        ...(tab.value === "acknowledgments" && owedCount > 0
          ? { count: owedCount, ...(overdueCount > 0 ? { countTone: "red" as const } : {}) }
          : {}),
      }))}
      activeHref={tabHref(activeTab)}
    />
  );

  const version = sop.current_version
    ? sopVersionLabel(sop.current_version)
    : sop.upcoming_version
      ? `${sopVersionLabel(sop.upcoming_version)} upcoming`
      : "No version yet";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DetailPageHeader
        title={sop.title}
        backHref={SOP_LIBRARY_PATH}
        tabs={tabs}
        statusSlot={
          <span className="flex min-w-0 items-center gap-2">
            <SopStatusPill status={sop.status} />
            {toSopRegulatoryKind(sop.regulatory_kind) === "part382_materials" ? (
              <span className="shrink-0 rounded-md bg-accent-blue/10 px-1.5 py-0.5 text-xs font-medium text-accent-blue">
                {SOP_REGULATORY_KIND_LABELS.part382_materials}
              </span>
            ) : null}
            <span className="truncate text-sm text-label-secondary">
              {sop.department.name} · {version}
            </span>
          </span>
        }
      >
        <SopHeaderActions sop={sop} />
      </DetailPageHeader>

      {activeTab === "read" ? (
        // Read and History draw their own body: the text on the grey and the rail beside it.
        <ReportingBoundary key="read" name="sop-read" variant="compact" fallbackClassName="h-64">
          <SopReadTab sop={sop} onLanguageChange={setLangParam} />
        </ReportingBoundary>
      ) : activeTab === "history" ? (
        <ReportingBoundary
          key="history"
          name="sop-history"
          variant="compact"
          fallbackClassName="h-64"
        >
          <SopHistoryTab sop={sop} />
        </ReportingBoundary>
      ) : (
        <Body>
          {activeTab === "audience" ? (
            <ReportingBoundary
              key="audience"
              name="sop-audience"
              variant="compact"
              fallbackClassName="h-64"
            >
              <SopAudienceTab sop={sop} />
            </ReportingBoundary>
          ) : activeTab === "duties" ? (
            <ReportingBoundary
              key="duties"
              name="sop-duties"
              variant="compact"
              fallbackClassName="h-64"
            >
              <SopDutiesTab sop={sop} />
            </ReportingBoundary>
          ) : (
            <ReportingBoundary
              key="acknowledgments"
              name="sop-acknowledgments"
              variant="compact"
              fallbackClassName="h-64"
            >
              <SopAcknowledgmentsTab sop={sop} />
            </ReportingBoundary>
          )}
        </Body>
      )}
    </div>
  );
}
