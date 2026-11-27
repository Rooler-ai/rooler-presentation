import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { TagBadgeList } from "@/entities/tag";
import type { DriverSummaryForTrailer as AssignedDriver } from "@/shared/api/generated/models";
import { formatDateTime } from "@/shared/lib/format";
import { OWNERSHIP_TYPE_LABELS } from "@/shared/lib/vehicle-ownership";
import {
  CompanyBadge,
  companyColumn,
  DriverPageLink,
  EntityLink,
  TableExpiryDateCell,
  TableWarningsCell,
} from "@/shared/ui";
import { GatewayStatusBadge, MotionStateBadge } from "@/shared/ui/telematics";

import { formatTrailerAging } from "../../lib/aging";
import type { TrailerRow } from "../../model/trailer";
import { AssignedDriversCell } from "./assigned-drivers-cell";
import { TrailerNotesCell } from "./trailer-notes-cell";
import { TrailerNumberCell } from "./trailer-number-cell";
import { TrailerStatusCell } from "./trailer-status-cell";
import type { TrailerColumnActions } from "./types";

/** Plain text, or an em dash when the field is empty — the board's blank cell. */
const Text = ({ value, mono }: { value: string | number | null | undefined; mono?: boolean }) =>
  value === null || value === undefined || value === "" || value === 0 ? (
    <span className="text-sm text-muted-foreground">—</span>
  ) : (
    <span className={mono ? "font-mono text-sm text-muted-foreground" : "text-sm"}>{value}</span>
  );

/**
 * `enableSorting` is deliberately absent on every column the board maps to a
 * backend sort field: `withServerSortability` rewrites the flag from the live
 * `query-config.sortable`, so declaring it here only contradicts what actually
 * ships. It stays on the columns that have no backend field at all.
 */
export function getTrailerColumns(actions: TrailerColumnActions): ColumnDef<TrailerRow>[] {
  return [
    {
      id: "trailerNumber",
      header: "Trailer Number",
      accessorKey: "trailerNumber",
      cell: ({ row }) => (
        <span className="flex min-w-0 items-center gap-2">
          <TrailerNumberCell
            value={row.getValue("trailerNumber")}
            href={actions.trailerHref(row.original.id)}
          />
          {/* Pool trailers are listed under every selection: the page's inline
              Assign sits by the number, and with no Company column (one
              company) the Unassigned pill does too. */}
          {row.original.isInPool ? (
            <>
              {actions.showCompany ? null : (
                <CompanyBadge company={null} className="shrink-0 text-xs" />
              )}
              {actions.renderPoolAction?.(row.original)}
            </>
          ) : null}
        </span>
      ),
      size: 200,
      minSize: 140,
      enableHiding: false,
    },
    // Only under several companies; "Unassigned" for a pool trailer.
    ...(actions.showCompany ? [companyColumn<TrailerRow>((row) => row.company)] : []),
    {
      id: "warnings",
      header: "Warnings",
      accessorKey: "warnings",
      enableSorting: false,
      cell: ({ row }) => <TableWarningsCell warnings={row.original.warnings} />,
      size: 120,
      minSize: 100,
    },
    {
      id: "year",
      header: "Year",
      accessorKey: "year",
      cell: ({ row }) => <Text value={row.getValue("year")} />,
      size: 100,
      minSize: 80,
    },
    {
      id: "make",
      header: "Make",
      accessorKey: "make",
      cell: ({ row }) => <Text value={row.getValue("make")} />,
      size: 140,
      minSize: 120,
    },
    {
      id: "model",
      header: "Model",
      accessorKey: "model",
      cell: ({ row }) => <Text value={row.getValue("model")} />,
      size: 140,
      minSize: 120,
    },
    {
      id: "vin",
      header: "VIN",
      accessorKey: "vin",
      cell: ({ row }) => <Text value={row.getValue("vin")} mono />,
      size: 200,
      minSize: 180,
    },
    {
      id: "plateNumber",
      header: "Plate Number",
      accessorKey: "plateNumber",
      cell: ({ row }) => <Text value={row.getValue("plateNumber")} mono />,
      size: 140,
      minSize: 120,
    },
    {
      id: "state",
      header: "State",
      accessorKey: "state",
      cell: ({ row }) => <Text value={row.getValue("state")} />,
      size: 100,
      minSize: 80,
    },
    {
      id: "ownership",
      header: "Ownership",
      accessorKey: "ownership",
      // The type is the answer at list density ("Owner operator", "Vendor");
      // whose name it is only matters once it is not the company's own.
      cell: ({ row }) => {
        const ownership = row.original.ownership;
        if (!ownership) return <Text value={null} />;
        return (
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm">
              {OWNERSHIP_TYPE_LABELS[ownership.ownership_type]}
            </span>
            {ownership.owner_name ? (
              <span className="truncate text-xs text-label-tertiary">{ownership.owner_name}</span>
            ) : null}
          </div>
        );
      },
      size: 180,
      minSize: 150,
    },
    {
      id: "assignedTruck",
      header: "Assigned Truck",
      accessorKey: "assignedTruck",
      cell: ({ row }) => {
        const truck = row.original.assignedTruck;
        if (!truck) return <Text value={null} />;
        return <EntityLink href={actions.truckHref(truck.uuid)}>{truck.truck_number}</EntityLink>;
      },
      size: 160,
      minSize: 140,
    },
    {
      id: "currentDriverName",
      header: "Operator",
      accessorKey: "currentDriverName",
      // The backend resolves the seat; `primaryDriverUuid` only carries the link.
      cell: ({ row }) =>
        row.original.currentDriverName ? (
          <DriverPageLink
            driverUuid={row.original.primaryDriverUuid}
            name={row.original.currentDriverName}
          />
        ) : (
          <Text value={null} />
        ),
      size: 200,
      minSize: 170,
    },
    {
      id: "assignedDrivers",
      header: "Assigned Drivers",
      accessorKey: "assignedDrivers",
      enableSorting: false,
      cell: ({ row }) => (
        <AssignedDriversCell drivers={row.getValue<AssignedDriver[]>("assignedDrivers")} />
      ),
      size: 200,
      minSize: 180,
    },
    {
      id: "status",
      header: "Status",
      accessorKey: "status",
      cell: ({ row }) => (
        <TrailerStatusCell
          value={row.getValue("status")}
          trailerId={row.original.id}
          onUpdateStatus={actions.onUpdateStatus}
        />
      ),
      size: 180,
      minSize: 160,
    },
    {
      id: "motionState",
      header: "Fleet Status",
      accessorKey: "motionState",
      cell: ({ row }) => <MotionStateBadge state={row.original.motionState} />,
      size: 140,
      minSize: 120,
    },
    {
      id: "motionDuration",
      header: "Aging",
      accessorKey: "motionDuration",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-sm tabular-nums text-label-secondary">
          {formatTrailerAging(row.original.motionDuration)}
        </span>
      ),
      size: 110,
      minSize: 90,
    },
    {
      id: "gatewayStatus",
      header: "Gateway",
      accessorKey: "gatewayStatus",
      cell: ({ row }) => <GatewayStatusBadge status={row.original.gatewayStatus} />,
      size: 150,
      minSize: 130,
    },
    {
      id: "currentLocation",
      header: "Location",
      accessorKey: "currentLocation",
      enableSorting: false,
      // A stale fix reads as a live one without its timestamp, so `position_at`
      // rides under the place name rather than hiding in a tooltip.
      cell: ({ row }) => {
        const location = row.original.currentLocation;
        if (!location) return <Text value={null} />;
        return (
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm">{location}</span>
            {row.original.positionAt ? (
              <span className="truncate text-xs text-label-tertiary">
                as of {formatDateTime(row.original.positionAt)}
              </span>
            ) : null}
          </div>
        );
      },
      size: 220,
      minSize: 180,
    },
    {
      id: "homeSite",
      header: "Home Site",
      accessorKey: "homeSite",
      enableSorting: false,
      cell: ({ row }) => <span className="text-sm">{row.getValue("homeSite")}</span>,
      size: 160,
      minSize: 120,
    },
    {
      id: "registrationExpiresOn",
      header: "Registration",
      accessorKey: "registrationExpiresOn",
      // `has_registration_doc=false` is the "No registration" warning's source —
      // say so here too rather than showing an unexplained blank.
      cell: ({ row }) => (
        <TableExpiryDateCell
          expiresOn={row.original.registrationExpiresOn}
          missingLabel={row.original.hasRegistrationDoc ? undefined : "No registration"}
        />
      ),
      size: 170,
      minSize: 150,
    },
    {
      id: "tags",
      header: "Tags",
      accessorKey: "tags",
      enableSorting: false,
      cell: ({ row }) => <TagBadgeList tags={row.original.tags} />,
      size: 200,
      minSize: 160,
    },
    {
      id: "notesCount",
      header: "Notes",
      accessorKey: "notesCount",
      cell: ({ row }) => (
        <TrailerNotesCell trailerId={row.original.id} count={row.original.notesCount} />
      ),
      size: 110,
      minSize: 90,
    },
    {
      id: "lastUpdatedAt",
      header: "Last Updated",
      accessorKey: "lastUpdatedAt",
      cell: ({ row }) => (
        <span className="text-muted-foreground text-sm">{row.getValue("lastUpdatedAt")}</span>
      ),
      size: 180,
      minSize: 160,
    },
  ];
}
