"use client";

import type { InsurancePolicyRead } from "@/shared/api/generated/models";
import { HoverPrefetchLink } from "@/shared/ui";
import { DetailPageSection } from "@/shared/ui/detail";

import { insuranceNoticesHref, type SyncCoverage } from "../../lib/documents";
import { coverageKindLabel } from "../../model/types";

/**
 * The schedule check that ran after the last write (`sync`): per coverage, how
 * many units are listed, missing or sold but still listed, which add / remove
 * notices it confirmed and how many notices it opened.
 */
export function SyncSummary({
  sync,
  coverages,
}: {
  sync: SyncCoverage[];
  coverages: readonly InsurancePolicyRead[];
}) {
  const opened = sync.reduce((sum, row) => sum + row.notices_opened, 0);

  return (
    <DetailPageSection
      title="Schedule check result"
      action={
        opened > 0 ? (
          <HoverPrefetchLink
            href={insuranceNoticesHref()}
            className="text-sm/5 font-semibold text-primary hover:underline"
          >
            See notices
          </HoverPrefetchLink>
        ) : undefined
      }
    >
      <ul className="flex flex-col gap-2">
        {sync.map((row, index) => {
          const coverage = coverages.find((item) => item.uuid === row.coverage_uuid);
          const parts = [
            `${row.listed} listed`,
            row.missing > 0 ? `${row.missing} missing` : null,
            row.sold_still_listed > 0 ? `${row.sold_still_listed} sold but still listed` : null,
            row.confirmed_adds > 0
              ? `${row.confirmed_adds} add notice${row.confirmed_adds === 1 ? "" : "s"} confirmed`
              : null,
            row.confirmed_removals > 0
              ? `${row.confirmed_removals} removal${row.confirmed_removals === 1 ? "" : "s"} confirmed`
              : null,
            `${row.notices_opened} notice${row.notices_opened === 1 ? "" : "s"} opened`,
          ].filter(Boolean);
          return (
            <li
              key={row.coverage_uuid ?? index}
              className="flex flex-col gap-0.5 rounded-xl border border-line px-3 py-2"
            >
              <span className="text-sm/5 font-semibold text-label">
                {coverage
                  ? `${coverageKindLabel(coverage.kind)} · ${coverage.insurer_name}`
                  : "Coverage"}
              </span>
              <span className="text-sm/5 font-medium text-label-secondary">
                {parts.join(" · ")}
              </span>
              {row.errors.map((error) => (
                <span key={error} className="text-sm/5 font-medium text-accent-red">
                  {error}
                </span>
              ))}
            </li>
          );
        })}
      </ul>
    </DetailPageSection>
  );
}
