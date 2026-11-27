"use client";

import { useState } from "react";

import { useBreadcrumbLabel } from "@/shared/hooks/use-breadcrumb-label";
import { isNotFoundError } from "@/shared/lib/errors";
import { formatDate, formatShortDateTime } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  CompanyBadge,
  InfoGridCard,
  NotInSelectionFallback,
  ScopedLink,
  useShowCompanyColumn,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { DetailSkeleton } from "@/shared/ui/detail-shell";
import { IconArrowNarrowLeft, IconClipboardCheck, IconMarkerPin01 } from "@/shared/ui/icons";

import { useYardVisit } from "../hooks/use-yard-visits";
import { yardVisitStatusInfo } from "../model/labels";
import { YardVisitArriveDialog } from "./yard-visit-arrive-dialog";
import { YardVisitCloseDialog } from "./yard-visit-close-dialog";
import { YardVisitFormDialog } from "./yard-visit-form-dialog";
import { YardVisitStatus } from "./yard-visit-status";

const checklistValue = (kind: string, value: unknown): string | null => {
  if (value === null || value === undefined || value === "") return null;
  if (kind === "check") return value === true ? "Yes" : "No";
  if (kind === "photos") {
    // The item's photo uuids; visits checked in before that hold a count.
    const count = Array.isArray(value) ? value.length : Number(value);
    return `${count} ${count === 1 ? "photo" : "photos"}`;
  }
  return String(value);
};

type DialogName = "edit" | "arrive" | "no_show" | "cancel";

/** One yard visit: what was planned, what happened, and the actions while it is planned. */
export function YardVisitDetailPage({
  visitUuid,
  backHref,
}: {
  visitUuid: string;
  backHref: string;
}) {
  const { data: visit, isLoading, error } = useYardVisit(visitUuid);
  const canManage = useCan(PERMISSIONS.YARD_VISIT_MANAGE);
  const showCompany = useShowCompanyColumn();
  const [dialog, setDialog] = useState<DialogName | null>(null);
  useBreadcrumbLabel(visitUuid, visit ? (visit.driver.name ?? visit.purpose_label) : null);

  const onOpenChange = (name: DialogName) => (next: boolean) => setDialog(next ? name : null);
  const actionable = Boolean(visit && canManage && visit.status === "planned");

  return (
    <div className="-mx-4 -my-4 flex min-h-0 flex-1 flex-col md:-mx-6 lg:-mx-8 lg:-my-6">
      <header className="flex min-h-[54px] shrink-0 flex-wrap items-center justify-between gap-3 bg-surface px-4 py-[11px]">
        <ScopedLink href={backHref} className="flex min-w-0 items-center gap-2">
          <IconArrowNarrowLeft className="size-6 shrink-0 text-label" aria-hidden="true" />
          <span className="truncate text-xl/8 font-medium text-label">Yard visits</span>
        </ScopedLink>
        {actionable ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" className="h-9" onClick={() => setDialog("cancel")}>
              Cancel visit
            </Button>
            <Button variant="outline" className="h-9" onClick={() => setDialog("no_show")}>
              No-show
            </Button>
            <Button variant="outline" className="h-9" onClick={() => setDialog("edit")}>
              Edit
            </Button>
            <Button className="h-9" onClick={() => setDialog("arrive")}>
              Check in
            </Button>
          </div>
        ) : null}
      </header>

      {isLoading ? (
        <div className="p-4">
          <DetailSkeleton rows={8} />
        </div>
      ) : !visit ? (
        isNotFoundError(error) ? (
          <NotInSelectionFallback
            title="Yard visit not found in the selected companies"
            backHref="/fleet/yard-visits"
            className="flex-1"
          />
        ) : (
          <div className="flex h-64 items-center justify-center text-label-secondary">
            The visit couldn’t be loaded.
          </div>
        )
      ) : (
        <div className="flex flex-col gap-3 p-4">
          <InfoGridCard
            icon={IconMarkerPin01}
            title={visit.purpose_label}
            items={[
              { label: "Status", value: <YardVisitStatus status={visit.status} /> },
              { label: "Planned for", value: formatShortDateTime(visit.planned_at) },
              { label: "Driver", value: visit.driver.name },
              { label: "Where", value: visit.yard?.name ?? visit.location_text },
              { label: "Truck", value: visit.truck?.name },
              { label: "Trailer", value: visit.trailer?.name },
              ...(visit.new_truck ? [{ label: "New truck", value: visit.new_truck.name }] : []),
              ...(visit.return_on
                ? [{ label: "Back on", value: formatDate(visit.return_on) }]
                : []),
              ...(showCompany
                ? [{ label: "Company", value: <CompanyBadge company={visit.company} /> }]
                : []),
              { label: "Note", value: visit.comment, span: "full" as const },
              ...(visit.close_note
                ? [
                    {
                      label: `${yardVisitStatusInfo(visit.status).label} note`,
                      value: visit.close_note,
                      span: "full" as const,
                    },
                  ]
                : []),
            ]}
          />
          {visit.status === "arrived" ? (
            <InfoGridCard
              icon={IconClipboardCheck}
              title="Check-in"
              items={[
                {
                  label: "Arrived",
                  value: visit.arrived_at ? formatShortDateTime(visit.arrived_at) : null,
                },
                { label: "Odometer", value: visit.odometer?.toLocaleString("en-US") },
                ...(visit.checklist ?? []).map((item) => ({
                  label: item.label,
                  value: checklistValue(item.kind, item.value),
                })),
              ]}
            />
          ) : null}
        </div>
      )}

      {visit && actionable ? (
        <>
          <YardVisitFormDialog
            open={dialog === "edit"}
            onOpenChange={onOpenChange("edit")}
            visit={visit}
          />
          <YardVisitCloseDialog
            visitUuid={visit.uuid}
            kind="no_show"
            open={dialog === "no_show"}
            onOpenChange={onOpenChange("no_show")}
          />
          <YardVisitCloseDialog
            visitUuid={visit.uuid}
            kind="cancel"
            open={dialog === "cancel"}
            onOpenChange={onOpenChange("cancel")}
          />
        </>
      ) : null}
      {/* Outside `actionable`: check-in flips the status, and its result screen has to follow. */}
      {visit ? (
        <YardVisitArriveDialog
          visit={visit}
          open={dialog === "arrive"}
          onOpenChange={onOpenChange("arrive")}
        />
      ) : null}
    </div>
  );
}
