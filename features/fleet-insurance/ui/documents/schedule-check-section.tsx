"use client";

import type { ReactNode } from "react";

import type {
  AppFleetInsuranceSchemasDocumentsUnitRef,
  ScheduleCheckCoverage,
} from "@/shared/api/generated/models";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { formatDate } from "@/shared/lib/format";
import { EntityLink, HoverPrefetchLink } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { DetailPageSection } from "@/shared/ui/detail";

import { useScheduleCheckQuery } from "../../hooks/use-documents";
import {
  documentKindLabel,
  insuranceDocumentHref,
  insuranceNoticesHref,
  readLastSchedule,
  readListingFrom,
  readUnconfirmed,
  scheduleStatePill,
  unitRefLabel,
  formatPageList,
} from "../../lib/documents";
import { coverageKindLabel } from "../../model/types";
import { InsurancePill, SectionLoadError } from "./insurance-pill";

/**
 * The schedule check (guide 06): per active coverage, whether the insurer's
 * vehicle list matches the fleet — the list it relies on, units missing from
 * it and sold units still on it (each opens a notice), units without a VIN,
 * VINs listed that aren't in the fleet, and documents still waiting for a
 * person's review.
 */
export function ScheduleCheckSection() {
  const check = useScheduleCheckQuery();
  const coverages = check.data?.coverages ?? [];

  return (
    <DetailPageSection title="Schedule check">
      {check.isPending ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      ) : check.isError ? (
        <SectionLoadError
          message="Couldn't load the schedule check."
          onRetry={() => void check.refetch()}
        />
      ) : coverages.length === 0 ? (
        <p className="text-sm/5 font-medium text-label-tertiary">
          No active coverage yet. Add one on the Policies tab, or upload its declarations page
          below.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {coverages.map((coverage) => (
            <ScheduleCheckCard key={coverage.coverage.uuid} check={coverage} />
          ))}
        </div>
      )}
    </DetailPageSection>
  );
}

function ScheduleCheckCard({ check }: { check: ScheduleCheckCoverage }) {
  const state = scheduleStatePill(check.state);
  const lastSchedule = readLastSchedule(check.last_schedule);
  const listingFrom = readListingFrom(check.listing_from);
  const unconfirmed = readUnconfirmed(check.unconfirmed);
  const missing = check.missing_units ?? [];
  const sold = check.sold_still_listed ?? [];
  const withoutVin = check.units_without_vin ?? [];
  const notInFleet = check.listed_not_in_fleet ?? [];
  const { coverage } = check;

  return (
    <article className="flex flex-col gap-3 rounded-xl border border-line p-3">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col">
          <h3 className="text-base/6 font-semibold text-label">
            {coverageKindLabel(coverage.kind)}
            <span className="font-medium text-label-secondary">
              {" "}
              · {coverage.insurer}
              {coverage.policy_number ? ` · ${coverage.policy_number}` : ""}
            </span>
          </h3>
          {state.hint ? (
            <p className="text-sm/5 font-medium text-label-tertiary">{state.hint}</p>
          ) : null}
        </div>
        <InsurancePill pill={state} />
      </header>

      <dl className="grid grid-cols-1 gap-x-6 gap-y-1 text-sm/5 sm:grid-cols-2">
        <Fact label="Last schedule">
          {lastSchedule ? (
            <HoverPrefetchLink
              href={insuranceDocumentHref(lastSchedule.uuid)}
              className="font-medium text-primary hover:underline"
            >
              {documentKindLabel(lastSchedule.kind)}, {formatDate(lastSchedule.uploaded_at)}
            </HoverPrefetchLink>
          ) : (
            "None yet"
          )}
          {lastSchedule ? (
            <span className="text-label-tertiary">
              {" "}
              · {lastSchedule.trusted ? "relied on" : "not relied on until confirmed"}
            </span>
          ) : null}
        </Fact>
        <Fact label="Listed">
          {check.listed_count} unit{check.listed_count === 1 ? "" : "s"}
          {listingFrom && listingFrom.endorsements_applied > 0 ? (
            <span className="text-label-tertiary">
              {" "}
              · with {listingFrom.endorsements_applied} later endorsement
              {listingFrom.endorsements_applied === 1 ? "" : "s"}
            </span>
          ) : null}
        </Fact>
      </dl>

      {missing.length > 0 || sold.length > 0 ? (
        <div className="flex flex-col gap-2 rounded-xl bg-surface-secondary p-3">
          {missing.length > 0 ? (
            <UnitGroup title="Missing from the list" tone="bad" units={missing} />
          ) : null}
          {sold.length > 0 ? (
            <UnitGroup title="Sold but still listed" tone="bad" units={sold} />
          ) : null}
          <p className="text-sm/5 font-medium text-label-tertiary">
            Each one opens a notice to the insurer.{" "}
            <HoverPrefetchLink
              href={insuranceNoticesHref()}
              className="font-semibold text-primary hover:underline"
            >
              See notices
            </HoverPrefetchLink>
          </p>
        </div>
      ) : null}

      {withoutVin.length > 0 ? (
        <UnitGroup
          title="Units without a VIN"
          hint="Can't be checked against the list — add the VIN on the unit."
          units={withoutVin}
        />
      ) : null}

      {notInFleet.length > 0 ? (
        <div className="flex flex-col gap-1">
          <p className="text-sm/5 font-semibold text-label">
            On the list, not in the fleet ({notInFleet.length})
          </p>
          <div className="flex flex-wrap gap-1.5">
            {notInFleet.map((vin) => (
              <span
                key={vin}
                className="rounded-lg border border-line px-2 py-0.5 font-mono text-xs/5 text-label-secondary"
              >
                {vin}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {unconfirmed.documents.length > 0 || !unconfirmed.terms_confirmed ? (
        <div className="flex flex-col gap-1">
          <p className="text-sm/5 font-semibold text-label">Waiting for review</p>
          {!unconfirmed.terms_confirmed ? (
            <p className="text-sm/5 font-medium text-label-secondary">
              The coverage terms aren&apos;t confirmed yet.
            </p>
          ) : null}
          <ul className="flex flex-col gap-0.5">
            {unconfirmed.documents.map((doc) => {
              const notes = [
                doc.unconfirmed_vins > 0
                  ? `${doc.unconfirmed_vins} VIN${doc.unconfirmed_vins === 1 ? "" : "s"} to check`
                  : null,
                doc.count_mismatch_pages.length > 0
                  ? `counts differ on ${formatPageList(doc.count_mismatch_pages)}`
                  : null,
                doc.low_confidence_pages.length > 0
                  ? `low confidence on ${formatPageList(doc.low_confidence_pages)}`
                  : null,
              ].filter(Boolean);
              return (
                <li key={doc.uuid} className="text-sm/5 font-medium text-label-secondary">
                  <HoverPrefetchLink
                    href={insuranceDocumentHref(doc.uuid)}
                    className="font-semibold text-primary hover:underline"
                  >
                    {documentKindLabel(doc.kind)}
                  </HoverPrefetchLink>
                  {notes.length > 0 ? ` — ${notes.join(", ")}` : null}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </article>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 gap-2">
      <dt className="shrink-0 font-medium text-label-tertiary">{label}</dt>
      <dd className="min-w-0 font-medium text-label">{children}</dd>
    </div>
  );
}

function UnitGroup({
  title,
  hint,
  tone,
  units,
}: {
  title: string;
  hint?: string;
  tone?: "bad";
  units: AppFleetInsuranceSchemasDocumentsUnitRef[];
}) {
  const { truckPageHref, trailerPageHref } = useEntityDetailUrlOpeners();
  return (
    <div className="flex flex-col gap-1">
      <p
        className={
          tone === "bad"
            ? "text-sm/5 font-semibold text-accent-red"
            : "text-sm/5 font-semibold text-label"
        }
      >
        {title} ({units.length})
      </p>
      {hint ? <p className="text-sm/5 font-medium text-label-tertiary">{hint}</p> : null}
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {units.map((unit, index) => {
          const label = unitRefLabel(unit);
          const href =
            unit.uuid && unit.in_fleet !== false
              ? unit.kind === "trailer"
                ? trailerPageHref(unit.uuid)
                : unit.kind === "truck"
                  ? truckPageHref(unit.uuid)
                  : null
              : null;
          return (
            <span key={unit.uuid ?? `${unit.vin}-${index}`} className="text-sm/5 font-medium">
              {href ? <EntityLink href={href}>{label}</EntityLink> : label}
              {unit.vin && unit.number ? (
                <span className="ms-1 font-mono text-xs text-label-tertiary">{unit.vin}</span>
              ) : null}
            </span>
          );
        })}
      </div>
    </div>
  );
}
