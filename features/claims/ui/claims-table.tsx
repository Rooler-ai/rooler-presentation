"use client";

import { useMemo } from "react";
import { Button } from "@/shared/ui/components/button";
import { cn } from "@/shared/lib/cn";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import {
  QueryFilterError,
  supportsFilter,
  type FilterRule,
  type QueryConfig,
} from "@/shared/ui/query-filters";
import { uid, withRule, withoutField } from "@/shared/ui/query-filters/model/rules";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { useDriverClaimsQuery, useTrailerClaimsQuery, useTruckClaimsQuery } from "../hooks";
import { getClaimsColumns } from "./columns";
import { useShowCompanyColumn } from "@/shared/ui";

/** The backend's flag for silence (BAC-475): set while nobody outside has been called or emailed for the company's days. */
const NO_CONTACT_FIELD = "contact_overdue_since";

/**
 * "No contact" — the claims the backend flags for silence (BAC-475), a toggle
 * beside the quick filters: on, the list asks for `contact_overdue_since
 * $isnotnull`. Shown only once the claims query-config lists the field with
 * that operator.
 *
 * NOT RENDERED ANYWHERE (2026-11-23). It was drawn by this table's company-list
 * toolbar, which no host ever showed and which is now removed; the company list
 * is `ClaimsBoard`, and `docs/tasks/safety-backend-sync.md` (D) describes this
 * toggle as the board's. Kept, exported, so wiring it there is one import —
 * that is a change a user sees, so it waits for a decision.
 */
export function NoContactToggle({
  config,
  rules,
  onChange,
}: {
  config: QueryConfig | undefined;
  rules: FilterRule[];
  onChange: (rules: FilterRule[]) => void;
}) {
  if (!supportsFilter(config, NO_CONTACT_FIELD, "$isnotnull")) return null;
  const active = rules.some((rule) => rule.field === NO_CONTACT_FIELD && rule.op === "$isnotnull");
  return (
    <Button
      type="button"
      variant="outline"
      aria-pressed={active}
      className={cn(
        "h-9 rounded-xl border-line px-3 shadow-none",
        active && "border-primary bg-primary/5 text-primary hover:text-primary",
      )}
      onClick={() =>
        onChange(
          active
            ? withoutField(rules, NO_CONTACT_FIELD)
            : withRule(withoutField(rules, NO_CONTACT_FIELD), {
                id: uid(),
                field: NO_CONTACT_FIELD,
                op: "$isnotnull",
                value: "",
              }),
        )
      }
    >
      No contact
    </Button>
  );
}

export type ClaimsTableProps = {
  /**
   * Scope the list to one driver's claims — first or second seat (the driver
   * detail page's Safety tab). The scoped read is drained up front to keep the
   * host's KPI figures complete.
   */
  driverUuid?: string;
  /**
   * Scope the list to one truck's claims (the truck detail page's Claims tab).
   * Drained up front like the driver scope, and for the same reason. Ignored
   * when `driverUuid` is also set — a claim seats both, so one host would be
   * asking two questions at once.
   */
  truckUuid?: string;
  /**
   * Scope the list to one trailer's claims (the trailer detail page's Claims
   * tab) — the trailer seat's twin of `truckUuid`, with the same caveats.
   */
  trailerUuid?: string;
  /**
   * The table has no toolbar: it is one titled section of a detail page, and
   * the company list is `ClaimsBoard`. The prop is what both hosts already
   * pass; it switches nothing any more. Row-level actions stay.
   */
  hideToolbar?: true;
  /** Size the grid to its rows instead of filling the host's height. */
  autoHeight?: boolean;
};

export function ClaimsTable({
  driverUuid,
  truckUuid,
  trailerUuid,
  autoHeight = false,
}: ClaimsTableProps) {
  // onOpenClaim navigates to the claim's full detail page (`?from=` included).
  const { onOpenClaim, onOpenTruck, onOpenTrailer, onOpenDriver } = useEntityDetailUrlOpeners();

  // ── List ──────────────────────────────────────────────────────────────────
  // Three read paths, at most one of them live: each is filtered server-side
  // and drained up front, so it has nothing left to fetch. The idle hooks sit
  // disabled on their own missing uuid rather than being called conditionally;
  // with no uuid at all every one is idle and the table is empty.
  const scope = driverUuid ? "driver" : truckUuid ? "truck" : trailerUuid ? "trailer" : null;

  const driverScoped = useDriverClaimsQuery(driverUuid);
  const truckScoped = useTruckClaimsQuery(scope === "truck" ? truckUuid : undefined);
  const trailerScoped = useTrailerClaimsQuery(scope === "trailer" ? trailerUuid : undefined);

  const source =
    scope === "driver" ? driverScoped : scope === "truck" ? truckScoped : trailerScoped;
  const { rows, isLoading, isError, error, refetch, isFetching } = source;

  // Both driver columns stay when driver-scoped: the driver matched on either
  // seat, so neither column is the redundant one — together they say which seat
  // they held and who rode the other. A claim names ONE truck and ONE trailer,
  // so that vehicle's column does repeat under its own scope and goes.
  const showCompany = useShowCompanyColumn();
  const columns = useMemo(() => {
    const all = getClaimsColumns({
      onOpenClaim,
      onOpenTruck,
      onOpenTrailer,
      onOpenDriver,
      showCompany,
    });
    return scope === "truck" || scope === "trailer"
      ? all.filter((column) => column.id !== scope)
      : all;
  }, [onOpenClaim, onOpenTruck, onOpenTrailer, onOpenDriver, scope, showCompany]);

  return (
    <div className={cn("flex min-h-0 w-full flex-col gap-0", autoHeight ? "max-h-full" : "h-full")}>
      <QueryFilterError
        isError={isError}
        error={error}
        fallback="Failed to load claims"
        onRetry={() => void refetch()}
        isRetrying={isFetching}
      />

      <div className={cn("flex min-h-0 flex-col", autoHeight ? "max-h-full" : "flex-1")}>
        <DataGridTable
          // Per-scope id: the column sets differ, so their saved visibility and
          // widths must not share a slot.
          tableId={`claims-table-${scope ?? "main"}`}
          autoHeight={autoHeight}
          compactLayout
          columns={columns}
          data={rows}
          getRowId={(row) => row.uuid}
          enableUserColumnPinLeft
          isLoading={isLoading}
          emptyState={scope ? `No claims for this ${scope}.` : undefined}
          // Without a toolbar the grid's default top margin is dead space that
          // would eat into a host-constrained height.
          renderToolbar={() => null}
        />
      </div>
    </div>
  );
}
