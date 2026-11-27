"use client";

import { useCallback, useState } from "react";

import { useSelectedCompanies } from "@/entities/user";
import { useUrlParam } from "@/shared/hooks";
import { httpStatusOf } from "@/shared/lib";
import { useSelectedCompanyUuids, useSingleCompanyId } from "@/shared/tenancy";
import { EntitySelect } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconBuilding07, IconSearchLg } from "@/shared/ui/icons";
import { PillTabs } from "@/shared/ui/pill-tabs";
import { ReportingBoundary } from "@/shared/ui/error-boundary";

import {
  useCarrierProfileQuery,
  useMyCarrierProfileQuery,
} from "../hooks/use-carrier-profile-query";
import { normalizeDot } from "../lib/dot";
import { resolveMineCompany } from "../lib/mine-company";
import {
  CARRIER_DOT_PARAM,
  CARRIER_SECTION_PARAM,
  CARRIER_SECTIONS,
  DEFAULT_CARRIER_SECTION,
  isCarrierSectionKey,
  type CarrierNavigation,
  type CarrierSectionKey,
} from "../model/sections";
import { CarrierSection } from "./carrier-section-registry";
import { CarrierSearchBox } from "./carrier-search-box";
import { FmcsaErrorState } from "./common/fmcsa-error-state";
import { CarrierHeader } from "./overview/carrier-header";
import { CarrierProfileCard } from "./overview/carrier-profile-card";

/**
 * Analytics > Public Safety Record — FMCSA's public record for one carrier.
 *
 * Opens on our own company (`GET /carriers/mine`); `?dot=` switches to any
 * other carrier, `?section=` picks the sub-section. Both are written through
 * native history (client-only state, no RSC round-trip). A company with no
 * USDOT number on its profile (`404`) lands on the search prompt instead.
 *
 * The record is one company's: under several selected companies a company
 * select beside the search says whose (the first of the selection until the
 * operator picks — `resolveMineCompany`), and the request names it. The page's
 * `?company=` stays as it is: the rest of the tab is FMCSA's public data by
 * DOT and needs no company at all.
 */
export function CarrierSafetyTab() {
  const [dotParam, setDotParam] = useUrlParam(CARRIER_DOT_PARAM, { native: true });
  const [sectionParam, setSectionParam] = useUrlParam(CARRIER_SECTION_PARAM, { native: true });

  const urlDot = normalizeDot(dotParam);
  const section: CarrierSectionKey = isCarrierSectionKey(sectionParam)
    ? sectionParam
    : DEFAULT_CARRIER_SECTION;

  const singleCompanyId = useSingleCompanyId();
  const selectedCompanies = useSelectedCompanies();
  const selectedCompanyUuids = useSelectedCompanyUuids();
  const [pickedCompany, setPickedCompany] = useState<string | null>(null);
  const mineCompany = resolveMineCompany(singleCompanyId, pickedCompany, selectedCompanies);
  const mine = useMyCarrierProfileQuery(mineCompany, { enabled: urlDot === null });
  const other = useCarrierProfileQuery(urlDot);
  const profileQuery = urlDot === null ? mine : other;

  const dotNumber = urlDot ?? normalizeDot(mine.data?.profile.dot_number);
  const mineHasNoDot = urlDot === null && mine.isError && httpStatusOf(mine.error) === 404;
  const profile = profileQuery.data ?? null;
  // An unknown DOT is a dead end; any other profile failure (FMCSA down) still
  // leaves the sections worth trying — they read other FMCSA datasets.
  const unknownCarrier = urlDot !== null && other.isError && httpStatusOf(other.error) === 404;

  const onOpenCarrier = useCallback<CarrierNavigation["onOpenCarrier"]>(
    (next) => setDotParam(normalizeDot(next)),
    [setDotParam],
  );
  const onOpenSection = useCallback<CarrierNavigation["onOpenSection"]>(
    (next) => setSectionParam(next === DEFAULT_CARRIER_SECTION ? null : next),
    [setSectionParam],
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <CarrierSearchBox onSelect={onOpenCarrier} className="w-full max-w-[480px]" />
        {urlDot === null && singleCompanyId === null && selectedCompanies.length > 1 ? (
          <EntitySelect
            entityType="company"
            value={mineCompany}
            onChange={setPickedCompany}
            params={{ only: selectedCompanyUuids ?? undefined }}
            placeholder="Whose record"
            className="w-[220px]"
          />
        ) : null}
        {urlDot !== null ? (
          <Button type="button" variant="outline" onClick={() => setDotParam(null)}>
            <IconBuilding07 className="size-4" aria-hidden />
            My company
          </Button>
        ) : null}
      </div>

      {mineHasNoDot ? (
        <SearchPrompt />
      ) : dotNumber === null ? (
        mine.isError ? (
          <FmcsaErrorState error={mine.error} onRetry={() => void mine.refetch()} />
        ) : (
          <HeaderSkeleton />
        )
      ) : (
        <>
          <ReportingBoundary
            name="carrier-safety-header"
            variant="compact"
            fallbackClassName="h-32"
          >
            {profile ? (
              <div className="flex flex-col gap-3">
                <CarrierHeader
                  dotNumber={dotNumber}
                  profile={profile}
                  onOpenCarrier={onOpenCarrier}
                  onOpenSection={onOpenSection}
                />
                <CarrierProfileCard profile={profile} />
              </div>
            ) : profileQuery.isError ? (
              <FmcsaErrorState
                error={profileQuery.error}
                onRetry={() => void profileQuery.refetch()}
              />
            ) : (
              <HeaderSkeleton />
            )}
          </ReportingBoundary>

          {unknownCarrier ? null : (
            <>
              <div className="overflow-x-auto">
                <PillTabs
                  ariaLabel="Safety record sections"
                  items={CARRIER_SECTIONS}
                  value={section}
                  onChange={onOpenSection}
                  className="[&>button]:shrink-0"
                />
              </div>
              <CarrierSection
                section={section}
                dotNumber={dotNumber}
                profile={profile}
                onOpenCarrier={onOpenCarrier}
                onOpenSection={onOpenSection}
              />
            </>
          )}
        </>
      )}
    </div>
  );
}

function HeaderSkeleton() {
  return <Skeleton className="h-32 w-full rounded-xl" />;
}

/** `/carriers/mine` answered 404: our company profile has no USDOT number. */
function SearchPrompt() {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-line bg-surface px-6 py-12 text-center">
      <IconSearchLg className="size-6 text-label-tertiary" aria-hidden />
      <p className="text-sm font-medium text-label">
        Look up any carrier&apos;s public safety record
      </p>
      <p className="max-w-md text-sm text-label-secondary">
        Your company profile has no USDOT number, so there&apos;s nothing to show for it yet. Search
        by USDOT number, MC number or carrier name above.
      </p>
    </div>
  );
}
