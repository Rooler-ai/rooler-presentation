"use client";

import type * as React from "react";
import type { MouseEvent } from "react";

import { companyFaultLabel, companyHref } from "@/entities/safety";
import type { ClaimRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import {
  DriverPageLink,
  EntityLink,
  HoverPrefetchLink,
  StatusBadge,
  TruncatedText,
  companyColumn,
} from "@/shared/ui";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import type { SortFieldMap } from "@/shared/ui/data-grid-table/server-sorting";

import {
  cargoClockView,
  claimAmountCell,
  claimCoverageKindLabel,
  claimDirectionLabel,
  claimIncidentFileLink,
  claimLastContact,
  claimMoneyCells,
  claimNextAction,
  claimStageBadge,
  claimTypeLabel,
  formatClaimLongDate,
  formatClaimShortDate,
  isPastClaimDay,
  type ClaimMoneyValue,
} from "../../lib/claims-board";

const stop = (event: MouseEvent) => event.stopPropagation();

/** The app's empty cell (Trailers, Drivers). */
const DASH = <span className="text-sm text-muted-foreground">—</span>;

/** A plain value at the grid's text size (density shrinks it); the formatters' "—" reads as empty. */
const textCell = (value: string | null | undefined) =>
  value?.trim() && value !== "—" ? <span className="truncate text-sm">{value}</span> : DASH;

/** Server text that can run long: one line, the rest in a tooltip. */
const longTextCell = (value: string | null | undefined) =>
  value?.trim() ? <TruncatedText className="text-sm">{value}</TruncatedText> : DASH;

/** Money as the other tables show it; "Not stated" (nothing in writing) reads muted, like a blank. */
const moneyCell = ({ value, stated }: ClaimMoneyValue) =>
  value === "—" ? (
    DASH
  ) : (
    <span className={cn("truncate text-sm tabular-nums", !stated && "text-muted-foreground")}>
      {value}
    </span>
  );

/** A main line with a muted second line under it (the stacked cells). */
const stackCell = (main: React.ReactNode, sub: React.ReactNode | null) => (
  <span className="flex min-w-0 flex-col">
    {main}
    {sub}
  </span>
);

const subLine = (text: string, className?: string) => (
  <TruncatedText className={cn("text-xs text-label-secondary", className)}>{text}</TruncatedText>
);

/** Decimal strings sort as numbers; a missing figure sorts as missing. */
const amountOf = (value: string | null | undefined) =>
  value === null || value === undefined || value === "" ? undefined : Number(value);

/**
 * column id → the list's sort field; `withServerSortability` keeps only what
 * `query-config.sortable` lists. Not Stage: the server sorts its legacy key,
 * which is neither the pipeline's order nor the label in the cell.
 */
export const CLAIMS_BOARD_SORT_FIELDS: SortFieldMap = {
  claim: "claim_id",
  type: "claim_type",
  direction: "direction",
  incident_date: "incident_date",
  location: "full_address",
  load: "load.load_number",
  truck: "truck.truck_number",
  trailer: "trailer.trailer_number",
  amount: "amount",
  next: "next_action_date",
  closed: "closed_at",
};

export interface ClaimsBoardColumnDeps {
  claimHref: (claimUuid: string) => string;
  loadHref: (loadUuid: string) => string;
  truckHref: (truckUuid: string) => string;
  trailerHref: (trailerUuid: string) => string;
  /** Several companies are selected (`useShowCompanyColumn()`) — adds the Company column. */
  showCompany?: boolean;
}

/**
 * The board's columns. What a claim needs next comes first, right after the
 * claim number (FRONTEND-320 #9): "Stage and fault", the Amount with its kind,
 * and "Next and last contact" — so they are on screen without scrolling.
 * The rest are one value each, as the app's other boards draw a truck, a
 * trailer or a type. The whole row opens the claim; the claim number and the
 * load, file, driver, truck and trailer cells are real links (they stop the
 * row click).
 */
export const getClaimsBoardColumns = ({
  claimHref,
  loadHref,
  truckHref,
  trailerHref,
  showCompany = false,
}: ClaimsBoardColumnDeps): ColumnDef<ClaimRead>[] => [
  {
    id: "claim",
    accessorFn: (claim) => claim.claim_id ?? "",
    header: "Claim #",
    enableHiding: false,
    size: 140,
    minSize: 120,
    // The claim is what this table is about, so its number is the link — the
    // Trucks number cell's look.
    cell: ({ row }) => (
      <HoverPrefetchLink
        href={claimHref(row.original.uuid)}
        onClick={stop}
        className="block min-w-0 truncate pr-2 text-sm font-medium hover:text-primary hover:underline [text-underline-position:from-font]"
      >
        {row.original.claim_id || "—"}
      </HoverPrefetchLink>
    ),
  },
  ...(showCompany ? [companyColumn<ClaimRead>((claim) => claim.company)] : []),
  {
    // The stage's dot + label, the incident file's fault decision under it
    // ("Shared · driver's part 40%"); no fault line without a file.
    id: "stage",
    accessorFn: (claim) => claimStageBadge(claim)?.label ?? "",
    header: "Stage and fault",
    size: 200,
    minSize: 150,
    cell: ({ row }) => {
      const stage = claimStageBadge(row.original);
      const fault = row.original.fault_label ?? companyFaultLabel(row.original.company_fault);
      return stackCell(
        stage ? (
          <StatusBadge
            label={stage.label}
            color={stage.color}
            className="max-w-full overflow-hidden whitespace-nowrap"
          />
        ) : (
          DASH
        ),
        fault ? subLine(fault) : null,
      );
    },
  },
  {
    // Handoff 30: our cost on an injury ("Paid by workers' comp"), what we're
    // recovering on a recovery claim ("To recover"), else what was claimed.
    id: "amount",
    accessorFn: (claim) => amountOf(claim.amount),
    header: "Amount",
    size: 160,
    minSize: 110,
    cell: ({ row }) => {
      const amount = claimAmountCell(row.original);
      return stackCell(moneyCell(amount), amount.label ? subLine(amount.label) : null);
    },
  },
  {
    // The next action (its date red once past) and the last outside contact
    // under it, red while the claim is overdue for contact. None once closed.
    id: "next",
    accessorFn: (claim) => claimNextAction(claim)?.date ?? "",
    header: "Next and last contact",
    size: 280,
    minSize: 170,
    cell: ({ row }) => {
      const next = claimNextAction(row.original);
      const contact = claimLastContact(row.original);
      const date = formatClaimShortDate(next?.date);
      const text = next?.text?.trim();
      const main =
        next && (date !== "—" || text) ? (
          <span className="flex min-w-0 items-baseline gap-1.5 text-sm">
            {date !== "—" ? (
              <span
                className={cn(
                  "shrink-0 tabular-nums",
                  isPastClaimDay(next.date) && "font-medium text-accent-red",
                )}
              >
                {date}
              </span>
            ) : null}
            {text ? <TruncatedText className="text-sm">{text}</TruncatedText> : null}
          </span>
        ) : (
          DASH
        );
      return stackCell(
        main,
        contact ? subLine(contact.label, contact.overdue ? "text-accent-red" : undefined) : null,
      );
    },
  },
  {
    id: "type",
    accessorFn: (claim) => claimTypeLabel(claim.claim_type),
    header: "Type",
    size: 140,
    minSize: 110,
    cell: ({ row }) => textCell(claimTypeLabel(row.original.claim_type)),
  },
  {
    id: "direction",
    accessorFn: (claim) => claimDirectionLabel(claim.direction),
    header: "Direction",
    size: 160,
    minSize: 130,
    cell: ({ row }) => textCell(claimDirectionLabel(row.original.direction)),
  },
  {
    // Part 3 S3 (handoff 12 §7): which coverage the driver's share is figured
    // under; blank for a driver injury or an old claim Rooler hasn't asked yet.
    id: "coverage",
    accessorFn: (claim) => claimCoverageKindLabel(claim.coverage_kind),
    header: "Coverage",
    size: 170,
    minSize: 130,
    cell: ({ row }) => textCell(claimCoverageKindLabel(row.original.coverage_kind)),
  },
  {
    id: "incident_date",
    accessorKey: "incident_date",
    header: "Incident date",
    size: 130,
    minSize: 110,
    cell: ({ row }) => textCell(formatClaimLongDate(row.original.incident_date)),
  },
  {
    id: "location",
    accessorFn: (claim) => claim.full_address?.trim() ?? "",
    header: "Location",
    size: 220,
    minSize: 140,
    cell: ({ row }) => longTextCell(row.original.full_address),
  },
  {
    id: "load",
    accessorFn: (claim) => claim.incident?.load_number ?? "",
    header: "Load",
    size: 120,
    minSize: 90,
    cell: ({ row }) => {
      const incident = row.original.incident;
      if (!incident?.load_uuid) return textCell(incident?.load_number);
      return (
        <EntityLink href={loadHref(incident.load_uuid)}>
          {incident.load_number || "Load"}
        </EntityLink>
      );
    },
  },
  {
    id: "incident_file",
    accessorFn: (claim) => claimIncidentFileLink(claim.incident)?.label ?? "",
    header: "Incident file",
    size: 140,
    minSize: 110,
    cell: ({ row }) => {
      const file = claimIncidentFileLink(row.original.incident);
      return file ? <EntityLink href={companyHref(file.path)}>{file.label}</EntityLink> : DASH;
    },
  },
  {
    id: "driver",
    accessorFn: (claim) => claim.first_driver?.full_name ?? "",
    header: "Driver",
    size: 180,
    minSize: 130,
    cell: ({ row }) => {
      const driver = row.original.first_driver;
      return driver?.full_name?.trim() ? (
        <DriverPageLink driverUuid={driver.uuid} name={driver.full_name} />
      ) : (
        DASH
      );
    },
  },
  {
    id: "co_driver",
    accessorFn: (claim) => claim.second_driver?.full_name ?? "",
    header: "Co-driver",
    size: 180,
    minSize: 130,
    cell: ({ row }) => {
      const driver = row.original.second_driver;
      return driver?.full_name?.trim() ? (
        <DriverPageLink driverUuid={driver.uuid} name={driver.full_name} />
      ) : (
        DASH
      );
    },
  },
  {
    id: "truck",
    accessorFn: (claim) => claim.truck?.truck_number ?? "",
    header: "Truck",
    size: 110,
    minSize: 90,
    cell: ({ row }) => {
      const truck = row.original.truck;
      return truck?.truck_number ? (
        <EntityLink href={truckHref(truck.uuid)}>{truck.truck_number}</EntityLink>
      ) : (
        DASH
      );
    },
  },
  {
    id: "trailer",
    accessorFn: (claim) => claim.trailer?.trailer_number ?? "",
    header: "Trailer",
    size: 110,
    minSize: 90,
    cell: ({ row }) => {
      const trailer = row.original.trailer;
      return trailer?.trailer_number ? (
        <EntityLink href={trailerHref(trailer.uuid)}>{trailer.trailer_number}</EntityLink>
      ) : (
        DASH
      );
    },
  },
  {
    id: "net_cost",
    accessorFn: (claim) => amountOf(claim.net_cost),
    header: "Net cost",
    size: 130,
    minSize: 100,
    cell: ({ row }) => moneyCell(claimMoneyCells(row.original).netCost),
  },
  {
    id: "cargo_clock",
    accessorFn: (claim) => claim.cargo_clock?.line ?? "",
    header: "Cargo clock",
    size: 300,
    minSize: 180,
    cell: ({ row }) => {
      const clock = cargoClockView(row.original.cargo_clock);
      if (!clock || (!clock.chip && !clock.line)) return DASH;
      return (
        <span className="flex min-w-0 items-center gap-3">
          {clock.chip ? (
            <StatusBadge label={clock.chip.label} color={clock.chip.color} className="shrink-0" />
          ) : null}
          {clock.line ? <TruncatedText className="text-sm">{clock.line}</TruncatedText> : null}
        </span>
      );
    },
  },
  {
    id: "closed",
    accessorKey: "closed_at",
    header: "Closed",
    size: 120,
    minSize: 100,
    cell: ({ row }) => textCell(formatClaimShortDate(row.original.closed_at)),
  },
];
