"use client";

import { useState } from "react";

import {
  DataQsChallengeDialog,
  DataQsRequestDrawer,
  defaultDataQsReason,
} from "@/features/inspection";

import type { DriverInspectionRow, DriverViolationRow } from "@/shared/api/generated/models";
import { Can, PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { DetailPageSection } from "@/shared/ui/detail";
import { IconAlertTriangle, IconArrowNarrowUpRight } from "@/shared/ui/icons";
import { ScopedLink } from "@/shared/ui";

import {
  formatCalendarDate,
  formatPoints,
  linkedByLabel,
  seatLabel,
} from "../model/driver-inspections-format";

export type InspectionViolationsPanelProps = {
  row: DriverInspectionRow;
  /** `/{scopeKey}/safety/inspection/{uuid}` — the full report. */
  href: string;
  onClose: () => void;
};

/**
 * The opened table row: how the inspection got to this driver and every
 * violation with its points math ("5 × 3 = 15 points") and DataQs hint, or the
 * clean-inspection note. "Challenge in DataQs" (`dataqs:write`) on a violation
 * drafts a request with it ticked — on the "ELD transfer failed" reason when it
 * carries the hint — and opens the draft (with `dataqs:read`).
 */
export function InspectionViolationsPanel({ row, href, onClose }: InspectionViolationsPanelProps) {
  const violations = row.violations ?? [];
  const title = row.report_number ? `Report ${row.report_number}` : "Inspection";
  const [challenge, setChallenge] = useState<DriverViolationRow | null>(null);
  const [openRequestUuid, setOpenRequestUuid] = useState<string | null>(null);
  // The drawer reads the request (`dataqs:read`); a writer without it only gets the toast.
  const canReadDataQs = useCan(PERMISSIONS.DATAQS_READ);

  return (
    <DetailPageSection
      title={title}
      action={
        <div className="flex items-center gap-1">
          <Button asChild variant="ghost" size="sm">
            <ScopedLink href={href}>
              Open report
              <IconArrowNarrowUpRight className="size-4" aria-hidden />
            </ScopedLink>
          </Button>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      <dl className="grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        <Fact label="Date" value={formatCalendarDate(row.inspection_date)} />
        <Fact label="Level" value={row.level_text ?? "—"} />
        <Fact label="Seat" value={seatLabel(row.slot)} />
        <Fact label="Linked" value={linkedByLabel(row.linked_by)} />
        {row.age_and_weight ? <Fact label="Age" value={row.age_and_weight} /> : null}
        {row.truck?.truck_number ? <Fact label="Truck" value={row.truck.truck_number} /> : null}
      </dl>
      {row.link_reason ? (
        <p className="mt-1 text-sm text-label-secondary">{row.link_reason}</p>
      ) : null}

      <div className="mt-3 flex flex-col divide-y divide-line rounded-xl border border-line">
        {violations.length === 0 ? (
          <p className="px-3 py-2.5 text-sm text-label-secondary">
            {row.clean_text ?? "No violations."}
          </p>
        ) : (
          violations.map((violation) => (
            <div key={violation.uuid} className="flex flex-col gap-1 px-3 py-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-label">
                    {violation.code}
                    {violation.unit ? (
                      <span className="ml-2 font-normal text-label-tertiary">
                        Unit {violation.unit}
                      </span>
                    ) : null}
                    {violation.out_of_service ? (
                      <span className="ml-2 font-medium text-accent-red">Out of service</span>
                    ) : null}
                  </p>
                  {violation.description ? (
                    <p className="text-sm text-label-secondary">{violation.description}</p>
                  ) : null}
                </div>
                <span className="shrink-0 text-sm font-semibold text-label tabular-nums">
                  {formatPoints(violation.points)} pts
                </span>
              </div>
              <p className="text-xs/5 text-label-tertiary">
                {violation.math}
                {violation.meta ? ` · ${violation.meta}` : ""}
              </p>
              {violation.hint ? (
                <p className="flex items-start gap-1.5 text-xs/5 text-accent-orange">
                  <IconAlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                  <span>{violation.hint}</span>
                </p>
              ) : null}
              <Can permission={PERMISSIONS.DATAQS_WRITE}>
                <div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-[10px]"
                    onClick={() => setChallenge(violation)}
                  >
                    Challenge in DataQs
                  </Button>
                </div>
              </Can>
            </div>
          ))
        )}
      </div>

      <Can permission={PERMISSIONS.DATAQS_WRITE}>
        <DataQsChallengeDialog
          open={challenge !== null}
          onOpenChange={(open) => {
            if (!open) setChallenge(null);
          }}
          inspectionUuid={row.uuid}
          violations={violations}
          preselectedViolationUuids={challenge ? [challenge.uuid] : undefined}
          defaultReason={defaultDataQsReason(challenge?.hint)}
          onCreated={(request) => {
            if (canReadDataQs) setOpenRequestUuid(request.uuid);
          }}
        />
      </Can>
      {canReadDataQs ? (
        <DataQsRequestDrawer
          requestUuid={openRequestUuid}
          onClose={() => setOpenRequestUuid(null)}
        />
      ) : null}
    </DetailPageSection>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 gap-2">
      <dt className="w-14 shrink-0 text-label-tertiary">{label}</dt>
      <dd className="min-w-0 truncate text-label">{value}</dd>
    </div>
  );
}
