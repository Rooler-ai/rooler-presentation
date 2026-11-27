"use client";

import React, { useCallback, useMemo, useState } from "react";
import { Plus } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import {
  QueryFilterButton,
  activeFieldCount,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilters,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
  type FilterFieldOption,
} from "@/shared/ui/query-filters";
import { inspectionsInspectionsQueryConfig } from "@/shared/api/generated/inspections/inspections";
import {
  ConfirmDialog,
  showApiErrorToast,
  showSuccessToast,
  toolbarIconButtonClass,
  ScopedLink,
  useScopedRouter,
  useShowCompanyColumn,
} from "@/shared/ui";
import { IconPlus } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";
import { logger } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import {
  useDeleteInspectionMutation,
  useDriverInspectionsQuery,
  useInfiniteInspectionsQuery,
  useTrailerInspectionsQuery,
  useTruckInspectionsQuery,
} from "../hooks";
import { INSPECTION_TYPE_OPTIONS, type InspectionRow } from "../model";
import { getInspectionColumns } from "./columns";
import { InspectionFormDialog } from "./inspection-form-dialog";

/** 36px square icon buttons of the design-refresh toolbar. */

/** Type in the filter reads as it does in the table. */
const INSPECTION_FILTER_OPTIONS: Record<string, FilterFieldOption[]> = {
  type: INSPECTION_TYPE_OPTIONS.map(({ value, label }) => ({ value, label })),
};

/** The dialog now edits only — creating happens on its own page. */
type FormState = { open: boolean; row: InspectionRow | null };

export interface InspectionsTableProps {
  /**
   * Where the "Add inspection" CTA goes — the create page's route, with any
   * seed params a host wants prefilled. Without it the toolbar draws no CTA,
   * which is what a toolbarless host wants anyway.
   */
  newInspectionHref?: string;
  /**
   * Scope the list to one driver's inspections — first or second seat (the
   * driver detail page's Safety tab).
   */
  driverUuid?: string;
  /** Scope the list to one truck's inspections (the truck detail page's tab). */
  truckUuid?: string;
  /** Scope the list to one trailer's inspections (the trailer detail page's tab). */
  trailerUuid?: string;
  /**
   * Drop the toolbar — filters and the Create CTA — leaving a bare
   * table, for hosts that embed the list as one titled section among several.
   * Row-level open / edit / delete stay.
   */
  hideToolbar?: boolean;
  /** Size the grid to its rows instead of filling the host's height. */
  autoHeight?: boolean;
  /**
   * Switches the grid's toolbar for the design's own header row — this title
   * on the left and the Create CTA on the right (Figma
   * 1948:151917). Ignored with `hideToolbar`, where the host draws its own
   * section title over a bare table.
   */
  title?: string;
}

export function InspectionsTable({
  newInspectionHref,
  driverUuid,
  truckUuid,
  trailerUuid,
  hideToolbar = false,
  autoHeight = false,
  title,
}: InspectionsTableProps = {}) {
  const router = useScopedRouter();
  const canCreate = useCan(PERMISSIONS.INSPECTION_CREATE);
  const canUpdate = useCan(PERMISSIONS.INSPECTION_UPDATE);
  const canDelete = useCan(PERMISSIONS.INSPECTION_DELETE);
  const [form, setForm] = useState<FormState>({ open: false, row: null });
  const [deleteTarget, setDeleteTarget] = useState<InspectionRow | null>(null);

  // Four read paths, at most one live: the company list pages as you scroll,
  // the driver-, truck- and trailer-scoped ones are filtered server-side and
  // drained up front, so they have nothing left to fetch.
  const scoped = Boolean(driverUuid || truckUuid || trailerUuid);

  // ── Server-side filters (driven by query-config, synced to URL) ───────────
  // Only the unscoped company list offers them: a scoped host drains its rows
  // through its own endpoint, which this envelope does not reach.
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "inspections",
    inspectionsInspectionsQueryConfig,
    // A toolbarless host draws no filter button, so it needs no config either.
    { enabled: !hideToolbar },
  );
  const { rules, setRules } = useUrlFilterRules();
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  const infinite = useInfiniteInspectionsQuery({
    filters,
    sort: "created_at:desc",
    limit: 50,
    enabled: !scoped,
  });
  const driverScoped = useDriverInspectionsQuery(driverUuid);
  const truckScoped = useTruckInspectionsQuery(truckUuid);
  const trailerScoped = useTrailerInspectionsQuery(trailerUuid);

  const source = truckUuid
    ? truckScoped
    : trailerUuid
      ? trailerScoped
      : driverUuid
        ? driverScoped
        : infinite;
  const { isLoading, isError, error, refetch, isFetching } = source;

  const rows = source.rows;
  const fetchNextPage = scoped ? undefined : infinite.fetchNextPage;
  const hasNextPage = scoped ? false : infinite.hasNextPage;
  const isFetchingNextPage = scoped ? false : infinite.isFetchingNextPage;

  const deleteMutation = useDeleteInspectionMutation();

  const openEdit = useCallback((row: InspectionRow) => setForm({ open: true, row }), []);
  const openDetail = useCallback(
    (row: InspectionRow) => {
      router.push(`/safety/inspection/${row.uuid}`);
    },
    [router],
  );

  const showCompany = useShowCompanyColumn();
  const columns = useMemo(
    () =>
      getInspectionColumns({
        isMutating: deleteMutation.isPending,
        canUpdate,
        canDelete,
        onOpen: openDetail,
        onEdit: openEdit,
        onDelete: setDeleteTarget,
        showCompany,
      }),
    [deleteMutation.isPending, canUpdate, canDelete, openDetail, openEdit, showCompany],
  );

  const renderToolbarLeft = useCallback(
    () => <h2 className="truncate text-xl/8 font-medium text-label">{title}</h2>,
    [title],
  );

  /**
   * The design's CTA: 36px, plus glyph, no column-filter button beside it.
   * Stays visible without `inspection:create`, but disabled — a disabled
   * button can't wrap a Link, so it drops `asChild` then.
   */
  const renderTitledToolbarRight = useCallback(
    () =>
      newInspectionHref ? (
        canCreate ? (
          <Button asChild className="h-9 gap-1.5 rounded-[10px] px-4">
            <ScopedLink href={newInspectionHref}>
              <IconPlus className="size-4" aria-hidden="true" />
              Create inspection
            </ScopedLink>
          </Button>
        ) : (
          <Button className="h-9 gap-1.5 rounded-[10px] px-4" disabled>
            <IconPlus className="size-4" aria-hidden="true" />
            Create inspection
          </Button>
        )
      ) : null,
    [canCreate, newInspectionHref],
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.uuid);
      showSuccessToast("Inspection deleted.");
      setDeleteTarget(null);
    } catch (error) {
      logger.captureException(error, { source: "inspection/delete" });
      showApiErrorToast(error, "Couldn't delete the inspection.");
    }
  };

  // Every visible toolbar is the design-refresh `bar`: one right-hand cluster —
  // filters, table settings, then the CTA. A titled host (a vehicle tab, Figma
  // 1948:151917) adds its section title on the left and keeps its CTA in the
  // right cluster instead, and its own 12px padding spaces the row off the
  // card, so the host contributes no gap of its own.
  const titled = Boolean(title) && !hideToolbar;

  return (
    <div
      className={cn(
        "flex min-h-0 w-full flex-col gap-4",
        autoHeight ? "max-h-full" : "h-full",
        (hideToolbar || titled) && "gap-0",
      )}
    >
      <QueryFilterError
        isError={isError}
        error={error}
        fallback="Failed to load inspections"
        onRetry={() => void refetch()}
        isRetrying={isFetching}
      />

      <div className={cn("flex min-h-0 flex-col", autoHeight ? "max-h-full" : "flex-1")}>
        <DataGridTable
          tableId={
            truckUuid
              ? "inspections-table-truck"
              : trailerUuid
                ? "inspections-table-trailer"
                : driverUuid
                  ? "inspections-table-driver"
                  : "inspections-table-main"
          }
          autoHeight={autoHeight}
          columns={columns}
          data={rows}
          getRowId={(row) => row.uuid}
          enableUserColumnPinLeft
          isLoading={isLoading}
          emptyState={
            truckUuid
              ? "No inspections for this truck."
              : driverUuid
                ? "No inspections for this driver."
                : undefined
          }
          fetchNextPage={fetchNextPage ? () => void fetchNextPage() : undefined}
          hasNextPage={Boolean(hasNextPage)}
          isFetchingNextPage={isFetchingNextPage}
          toolbarVariant={hideToolbar ? undefined : "bar"}
          flushToolbar={!hideToolbar}
          /* A titled host is scoped to one vehicle and keeps its heading; the
             company list gets `query-config.quick_filters` instead. */
          renderToolbarLeft={
            titled
              ? renderToolbarLeft
              : () => (
                  <QueryQuickFilters
                    config={queryConfig}
                    rules={rules}
                    onChange={setRules}
                    options={INSPECTION_FILTER_OPTIONS}
                  />
                )
          }
          renderToolbarRight={titled ? renderTitledToolbarRight : undefined}
          // The company list's own cluster: server filters, then the Create
          // CTA past the table-settings gear. A titled host is scoped to one
          // vehicle, so it gets neither.
          renderToolbarEnd={
            hideToolbar || titled ? undefined : (
              <QueryFilterButton
                config={queryConfig}
                isLoading={isConfigLoading}
                activeCount={activeFieldCount(rules)}
                open={filtersOpen}
                onOpenChange={setFiltersOpen}
                className={toolbarIconButtonClass}
              />
            )
          }
          renderBeforeBody={
            hideToolbar || titled ? undefined : (
              <QueryFilterPanel
                config={queryConfig}
                rules={rules}
                onChange={setRules}
                options={INSPECTION_FILTER_OPTIONS}
                open={filtersOpen}
              />
            )
          }
          renderToolbarAfterSettings={
            hideToolbar || titled || !newInspectionHref ? undefined : canCreate ? (
              <Button asChild className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none">
                <ScopedLink href={newInspectionHref}>
                  <Plus className="mr-1.5 size-4" />
                  Add inspection
                </ScopedLink>
              </Button>
            ) : (
              <Button className="h-9 rounded-[10px] px-4 shadow-none" disabled>
                <Plus className="mr-1.5 size-4" />
                Add inspection
              </Button>
            )
          }
          // Without a toolbar the grid's default top margin is dead space that
          // would eat into a host-constrained height. A titled grid drops the
          // same margins for the opposite reason: the design spaces the row by
          // the toolbar's own 12px, and the grid's `mt-2` + `mt-3` on top of
          // that opened a gap two and a half times the drawn one. `-mb-1`
          // absorbs the 4px the compact layout still keeps between the two.
          renderToolbar={
            hideToolbar
              ? () => null
              : titled
                ? (toolbar) => <div className="-mb-1">{toolbar}</div>
                : undefined
          }
          compactLayout
        />
      </div>

      <InspectionFormDialog
        open={form.open}
        onOpenChange={(open) => setForm((prev) => ({ ...prev, open }))}
        mode="edit"
        inspection={form.row?.raw ?? null}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Are you sure you want to delete this inspection?"
        description={
          <>
            This permanently removes inspection{" "}
            <span className="font-medium text-foreground">{deleteTarget?.reportNumber ?? ""}</span>.
            This action cannot be undone.
          </>
        }
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={deleteMutation.isPending}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}

export default React.memo(InspectionsTable);
