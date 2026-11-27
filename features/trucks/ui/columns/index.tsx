import type { ColumnDef } from "@/shared/ui/data-grid-table";
import type { TruckRow } from "../../model/truck";
import type { DriverSummaryForTruck as AssignedDriver } from "@/shared/api/generated/models";
import type { TruckColumnActions } from "./types";
import { TruckNumberCell } from "./truck-number-cell";
import { AssignedDriversCell } from "./assigned-drivers-cell";
import { TruckStatusCell } from "./truck-status-cell";
import { GatewayStatusBadge, MotionStateBadge } from "@/shared/ui/telematics";
import { CompanyBadge, companyColumn } from "@/shared/ui";

export function getTruckColumns(actions: TruckColumnActions): ColumnDef<TruckRow>[] {
  return [
    {
      id: "truckNumber",
      header: "Truck Number",
      accessorKey: "truckNumber",
      cell: ({ row }) => (
        <span className="flex min-w-0 items-center gap-2">
          <TruckNumberCell
            value={row.getValue("truckNumber")}
            href={actions.truckHref(row.original.id)}
          />
          {/* Pool trucks are listed under every selection: the page's inline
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
    // Only under several companies; "Unassigned" for a pool truck.
    ...(actions.showCompany ? [companyColumn<TruckRow>((row) => row.company)] : []),
    {
      id: "make",
      header: "Make",
      accessorKey: "make",
      cell: ({ row }) => <span className="text-sm">{row.getValue("make")}</span>,
      size: 140,
      minSize: 120,
    },
    {
      id: "model",
      header: "Model",
      accessorKey: "model",
      cell: ({ row }) => <span className="text-sm">{row.getValue("model")}</span>,
      size: 140,
      minSize: 120,
    },
    {
      id: "year",
      header: "Year",
      accessorKey: "year",
      cell: ({ row }) => <span className="text-sm">{row.getValue("year")}</span>,
      size: 100,
      minSize: 80,
    },
    {
      id: "odometer",
      header: "Odometer",
      accessorKey: "odometer",
      cell: ({ row }) => (
        <span className="flex items-baseline justify-end gap-1.5 text-sm tabular-nums">
          {row.getValue("odometer")}
          {/* A live ELD figure and a hand-entry from three weeks ago must not
              read the same, so the source rides along with the number. */}
          {row.original.odometerSource ? (
            <span className="text-label-tertiary truncate text-[11px]">
              {row.original.odometerSource}
            </span>
          ) : null}
        </span>
      ),
      size: 190,
      minSize: 150,
    },
    {
      id: "vin",
      header: "VIN",
      accessorKey: "vin",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-muted-foreground text-sm font-mono">{row.getValue("vin")}</span>
      ),
      size: 200,
      minSize: 180,
    },
    {
      id: "plateNumber",
      header: "Plate Number",
      accessorKey: "plateNumber",
      enableSorting: false,
      cell: ({ row }) => <span className="text-sm font-mono">{row.getValue("plateNumber")}</span>,
      size: 140,
      minSize: 120,
    },
    {
      id: "state",
      header: "State",
      accessorKey: "state",
      enableSorting: false,
      cell: ({ row }) => <span className="text-sm">{row.getValue("state")}</span>,
      size: 100,
      minSize: 80,
    },
    {
      id: "color",
      header: "Color",
      accessorKey: "color",
      enableSorting: false,
      cell: ({ row }) => <span className="text-sm">{row.getValue("color")}</span>,
      size: 120,
      minSize: 100,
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
      id: "currentLocation",
      header: "Current Location",
      accessorKey: "currentLocation",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-muted-foreground text-sm">{row.getValue("currentLocation")}</span>
      ),
      size: 200,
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
      id: "gatewayStatus",
      header: "Gateway",
      accessorKey: "gatewayStatus",
      enableSorting: false,
      cell: ({ row }) => (
        <GatewayStatusBadge status={(row.getValue("gatewayStatus") as string) || null} />
      ),
      size: 150,
      minSize: 130,
    },
    {
      id: "motionState",
      header: "Motion State",
      accessorKey: "motionState",
      enableSorting: false,
      cell: ({ row }) => <MotionStateBadge state={row.getValue("motionState")} />,
      size: 140,
      minSize: 120,
    },
    {
      id: "motionDuration",
      header: "Motion Duration",
      accessorKey: "motionDuration",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-muted-foreground text-sm">{row.getValue("motionDuration")}</span>
      ),
      size: 160,
      minSize: 140,
    },
    {
      id: "status",
      header: "Status",
      accessorKey: "status",
      cell: ({ row }) => (
        <TruckStatusCell
          value={row.getValue("status")}
          truckId={row.original.id}
          onUpdateStatus={actions.onUpdateStatus}
        />
      ),
      size: 180,
      minSize: 160,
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
