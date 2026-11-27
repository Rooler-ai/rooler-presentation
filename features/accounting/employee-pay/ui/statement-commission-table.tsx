"use client";

import { useMemo, useState, type ReactNode } from "react";

import { formatUnitCount, isManualBasis } from "@/entities/employee";
import type { CommissionItem, CommissionStop } from "@/shared/api/generated/models";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { formatDate, formatMiles, formatMoney } from "@/shared/lib/format";
import { ScopedLink, SearchField, StopCell, TruncatedText } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { DataGridTable, type ColumnDef } from "@/shared/ui/data-grid-table";

import {
  useEmployeePayCommissionItemsQuery,
  type EmployeePayLineRef,
} from "../hooks/use-employee-pay-query";
import {
  commissionItemHref,
  commissionItemRate,
  commissionStopAddress,
  commissionUnitLabel,
  isLoadBasis,
  sumCommissionMiles,
} from "../lib/commission-items";
import { FooterLabel, FooterValue } from "./statement-table-parts";

const blank = <span className="text-label-tertiary">—</span>;

/** A load's first pickup or last delivery in the driver Trips table's own cell. */
function ItemStop({
  stop,
  tone,
  fallbackDate,
}: {
  stop: CommissionStop | null | undefined;
  tone: "pickup" | "delivery";
  /** The day shown when the stop has none of its own. */
  fallbackDate?: string | null;
}) {
  const address = commissionStopAddress(stop);
  if (!address) return blank;
  const day = stop?.scheduled_date || fallbackDate;
  // No badge: the item names the two ends of the load, not their place among its stops.
  return <StopCell address={address} date={day ? formatDate(day) : null} tone={tone} />;
}

/**
 * The Trips tab of a statement's page — what the commission is counted from,
 * laid out as a driver's Trips: the load, its pickup and delivery, its miles,
 * its gross, the pay rate and what it earns ("Commission" here, "Driver pay"
 * there), with the count and the sums in the totals row. The items are the
 * loads the person dispatched or their team delivered (BAC-547 gave each its
 * stops, miles and broker); for a basis that counts something else (the
 * drivers hired from a recruiter's candidates) the same table lists those by
 * name, and the tab keeps the name "Commission".
 *
 * Read-only: what counts is decided by the contract's basis, not picked here.
 * A settled statement shows the items counted on the day it was settled
 * (`frozen`); a commission typed each month counts nothing.
 */
export function StatementCommissionTable({
  lineRef,
  heading,
  countsNothing = false,
}: {
  lineRef: EmployeePayLineRef;
  /** The table's name at the left of its toolbar — set on the Summary tab. */
  heading?: ReactNode;
  /** A fixed salary: nothing is counted, so nothing is asked for and the table says so. */
  countsNothing?: boolean;
}) {
  const { data, isLoading, isError, error, refetch } = useEmployeePayCommissionItemsQuery(lineRef, {
    enabled: !countsNothing,
  });
  // As a driver's Trips: a search by load number, on the listed items.
  const [search, setSearch] = useState("");
  const all = useMemo(() => data?.items ?? [], [data]);
  const items = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return needle
      ? all.filter((item) => (item.reference ?? "").toLowerCase().includes(needle))
      : all;
  }, [all, search]);
  const isManual = isManualBasis(data?.commission_basis);
  const loads = isLoadBasis(data?.commission_basis);
  // Hired drivers carry no money of their own: the column would be all zeros.
  const hasAmounts = useMemo(() => all.some((item) => Number(item.amount) !== 0), [all]);
  const miles = useMemo(() => sumCommissionMiles(all), [all]);

  const columns = useMemo<ColumnDef<CommissionItem>[]>(() => {
    const totals = data && !isManual ? data : null;

    const reference: ColumnDef<CommissionItem> = {
      id: "reference",
      accessorFn: (row) => row.reference ?? "",
      header: loads ? "Load #" : "#",
      cell: ({ row }) => {
        const href = commissionItemHref(row.original);
        return href ? (
          <ScopedLink href={href} className="font-medium text-primary hover:underline">
            {row.original.reference || "Open"}
          </ScopedLink>
        ) : (
          <span className="font-medium">{row.original.reference || "—"}</span>
        );
      },
      // "2 trips", as under a driver's Trips.
      footer: () =>
        totals ? (
          <FooterLabel>
            {formatUnitCount(
              totals.units_count,
              commissionUnitLabel(totals.commission_basis, totals.unit_label),
            )}
          </FooterLabel>
        ) : null,
      size: 150,
      minSize: 120,
    };

    const date: ColumnDef<CommissionItem> = {
      id: "date",
      accessorFn: (row) => row.date ?? "",
      // A load counts in the month it was delivered in.
      header: loads ? "Delivered" : "Date",
      cell: ({ row }) => formatDate(row.original.date),
      size: 130,
      minSize: 110,
    };

    const money: ColumnDef<CommissionItem>[] = [];
    if (hasAmounts) {
      money.push({
        id: "amount",
        // A number, so the column sorts by size, not by its digits.
        accessorFn: (row) => Number(row.amount),
        header: loads ? "Gross" : "Amount",
        cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.amount)}</span>,
        footer: () =>
          totals ? <FooterValue>{formatMoney(totals.base_amount)}</FooterValue> : null,
        size: 130,
        minSize: 110,
      });
    }
    money.push(
      {
        id: "pay_rate",
        header: "Pay rate",
        // How this item's share is reached: "2% of $1,400.00", "$50.00 per hired driver".
        cell: ({ row }) =>
          totals ? (
            <span className="text-label-secondary tabular-nums">
              {commissionItemRate(totals, row.original)}
            </span>
          ) : null,
        size: 180,
        minSize: 140,
        enableSorting: false,
      },
      {
        id: "commission",
        accessorFn: (row) => Number(row.commission),
        header: "Commission",
        cell: ({ row }) => (
          <span className="font-medium tabular-nums">{formatMoney(row.original.commission)}</span>
        ),
        footer: () =>
          totals ? <FooterValue>{formatMoney(totals.commission_calculated)}</FooterValue> : null,
        size: 140,
        minSize: 110,
      },
    );

    if (!loads) {
      return [
        reference,
        {
          id: "title",
          accessorFn: (row) => row.title ?? "",
          header: "Name",
          cell: ({ row }) =>
            row.original.title ? <TruncatedText>{row.original.title}</TruncatedText> : blank,
          size: 380,
          minSize: 180,
        },
        date,
        ...money,
      ];
    }

    const milesCell = (value: string | null | undefined) =>
      value == null || value === "" ? (
        blank
      ) : (
        <span className="tabular-nums">{formatMiles(value)}</span>
      );

    return [
      reference,
      {
        id: "pickup",
        accessorFn: (row) => commissionStopAddress(row.origin) ?? "",
        header: "Pickup",
        // An item from before the load's stops were sent has only its title:
        // the route in one string stands in the first of the two cells.
        cell: ({ row }) =>
          !row.original.origin && !row.original.destination && row.original.title ? (
            <TruncatedText>{row.original.title}</TruncatedText>
          ) : (
            <ItemStop stop={row.original.origin} tone="pickup" />
          ),
        size: 220,
        minSize: 160,
      },
      {
        id: "delivery",
        accessorFn: (row) => commissionStopAddress(row.destination) ?? "",
        header: "Delivery",
        // The day under it is the delivery's; without one, the day the load
        // counted in the month (its delivery day too).
        cell: ({ row }) => (
          <ItemStop
            stop={row.original.destination}
            tone="delivery"
            fallbackDate={row.original.date}
          />
        ),
        size: 240,
        minSize: 160,
      },
      {
        id: "loaded_miles",
        accessorFn: (row) => Number(row.loaded_miles ?? 0),
        header: "Loaded",
        cell: ({ row }) => milesCell(row.original.loaded_miles),
        size: 110,
        minSize: 90,
      },
      {
        id: "empty_miles",
        accessorFn: (row) => Number(row.empty_miles ?? 0),
        header: "Empty",
        cell: ({ row }) => milesCell(row.original.empty_miles),
        size: 110,
        minSize: 90,
      },
      {
        id: "total_miles",
        accessorFn: (row) => Number(row.total_miles ?? 0),
        header: "Miles",
        cell: ({ row }) => milesCell(row.original.total_miles),
        // Summed here: the items are all on the page, and the answer has no miles total.
        footer: () =>
          totals && miles !== null ? <FooterValue>{formatMiles(miles)}</FooterValue> : null,
        size: 110,
        minSize: 90,
      },
      ...money,
    ];
  }, [data, isManual, loads, hasAmounts, miles]);

  if (isError) {
    return (
      <div className="flex flex-col items-start gap-2 py-6">
        <p className="text-sm text-label-secondary">
          {getApiErrorMessage(error, "Failed to load what the commission is counted from")}
        </p>
        <Button variant="outline" size="sm" onClick={() => void refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  return (
    <div className="flex min-h-[140px] flex-col gap-3">
      <DataGridTable<CommissionItem, unknown>
        tableId="employee-statement-commission"
        columns={columns}
        data={items}
        getRowId={(row, index) => row.uuid ?? `${row.reference ?? "item"}-${index}`}
        isLoading={isLoading}
        // Only the Summary's heading, as a driver's Trips: no "Counted from … at …"
        // line (the product owner, 2026-11-24) — the pill in the header and the
        // Pay rate column say how the commission is counted.
        renderToolbarLeft={heading ? () => heading : undefined}
        renderToolbarRight={
          countsNothing
            ? undefined
            : () => (
                <SearchField
                  value={search}
                  onChange={setSearch}
                  placeholder={loads ? "Search by load number" : "Search by number"}
                  aria-label="Search trips by load number"
                  className="w-[220px]"
                />
              )
        }
        emptyState={
          countsNothing
            ? "A fixed salary counts no trips."
            : isManual
              ? "This commission is typed each month, so nothing is counted for it."
              : !data
                ? undefined
                : search.trim() && all.length > 0
                  ? "No load matches."
                  : loads
                    ? "Nothing counts for this month yet. A load counts when it is completed or invoiced and was delivered in the month."
                    : "Nothing counts for this month yet. A hired driver counts in the month they were hired."
        }
        toolbarVariant="bar"
        compactLayout
        flushToolbar
        autoHeight
        virtualized={false}
        estimatedRowHeight={40}
        enableUserColumnPinLeft={false}
        enableUserColumnPinRight={false}
      />
    </div>
  );
}
