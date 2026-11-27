"use client";
import { getApiErrorMessage } from "@/shared/lib/errors";

import { memo, useMemo, useState, type ReactNode } from "react";
import { Plus } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import {
  ConfirmDialog,
  showErrorToast,
  showSuccessToast,
  toolbarIconButtonClass,
  useScopedRouter,
} from "@/shared/ui";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilters,
  activeFieldCount,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";
import { fuelCardsQueryConfig } from "@/shared/api/generated/fuel-cards/fuel-cards";
import type { FuelCardRead, FuelCardStatus } from "@/shared/api/generated/models";

import { useDeleteFuelCardMutation } from "../hooks/use-fuel-card-mutations";
import { useInfiniteFuelCardsQuery } from "../hooks/use-fuel-cards-query";
import { FUEL_CARD_STATUS_LABELS, FUEL_CARD_STATUS_VALUES } from "../model/labels";
import { FuelCardFormDialog } from "./fuel-card-form-dialog";
import { getFuelCardColumns } from "./fuel-cards-columns";

/**
 * A field this board owns through another control, kept out of the toolbar's
 * quick filters — the toolbar's own status Select already drives it.
 * Two controls over one filter contradict each other; it stays available in
 * the panel.
 */
const FUEL_CARDS_QUICK_FILTER_EXCLUDE = ["status"];
/** 36px square icon buttons of the design-refresh toolbar (Figma 1083:65042). */

/**
 * Fuel cards inventory (Figma 1083:62678): design-refresh bar toolbar — status
 * dropdown, filters, table settings and the "Add card" CTA all in the
 * right cluster — over a gridded table whose rows open the card's detail page
 * and carry an edit/delete action rail.
 */
export interface FuelCardsTableProps {
  /** Extra toolbar-end content (e.g. the import button) — set in `app/`. */
  renderToolbarEnd?: ReactNode;
}

export function FuelCardsTable({ renderToolbarEnd }: FuelCardsTableProps = {}) {
  const router = useScopedRouter();

  const canCreate = useCan(PERMISSIONS.FUEL_CARD_CREATE);
  const canUpdate = useCan(PERMISSIONS.FUEL_CARD_UPDATE);
  const canDelete = useCan(PERMISSIONS.FUEL_CARD_DELETE);
  const [status, setStatus] = useState<FuelCardStatus | "all">("all");
  const [createOpen, setCreateOpen] = useState(false);
  // The staged card outlives its dialog's close animation on purpose — clearing
  // it with `open` would blank the title/description mid-exit.
  const [editingCard, setEditingCard] = useState<FuelCardRead | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deletingCard, setDeletingCard] = useState<FuelCardRead | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "fuel-cards",
    fuelCardsQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules();
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  const {
    isError: isListError,
    error: listError,
    refetch: refetchList,
    isFetching: isListFetching,
    rows,
    isLoading,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useInfiniteFuelCardsQuery({
    status,
    filters,
  });

  const deleteMutation = useDeleteFuelCardMutation();

  const columns = useMemo(
    () =>
      getFuelCardColumns({
        canUpdate,
        canDelete,
        onEdit: (card) => {
          setEditingCard(card);
          setEditOpen(true);
        },
        onDelete: (card) => {
          setDeletingCard(card);
          setDeleteOpen(true);
        },
      }),
    [canUpdate, canDelete],
  );

  const handleDeleteConfirm = () => {
    if (!deletingCard) return;
    deleteMutation.mutate(deletingCard.uuid, {
      onSuccess: () => {
        showSuccessToast("Fuel card deleted");
        setDeleteOpen(false);
      },
      onError: (error) =>
        showErrorToast(getApiErrorMessage(error, "Failed to delete the fuel card")),
    });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DataGridTable
        tableId="fuel-cards"
        autoHeight
        toolbarVariant="bar"
        compactLayout
        flushToolbar
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        onRowClick={(row) => router.push(`/fuel/cards/${row.uuid}`)}
        // The status dropdown leads the right cluster.
        renderToolbarRight={() => (
          <Select value={status} onValueChange={(v) => setStatus(v as FuelCardStatus | "all")}>
            <SelectTrigger
              className="h-9 w-[220px] rounded-[10px] border-line shadow-none"
              aria-label="Filter by status"
            >
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {FUEL_CARD_STATUS_VALUES.map((value) => (
                <SelectItem key={value} value={value}>
                  {FUEL_CARD_STATUS_LABELS[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        /* `query-config.quick_filters` — the dimensions the backend ranks first
           for this entity. Renders nothing when it declares none. */
        renderToolbarLeft={() => (
          <QueryQuickFilters
            config={queryConfig}
            rules={rules}
            onChange={setRules}
            exclude={FUEL_CARDS_QUICK_FILTER_EXCLUDE}
          />
        )}
        renderToolbarEnd={
          <>
            <QueryFilterButton
              config={queryConfig}
              isLoading={isConfigLoading}
              activeCount={activeFieldCount(rules)}
              open={filtersOpen}
              onOpenChange={setFiltersOpen}
              className={toolbarIconButtonClass}
            />
            {renderToolbarEnd}
          </>
        }
        renderToolbarAfterSettings={
          <Button
            className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
            onClick={() => setCreateOpen(true)}
            disabled={!canCreate}
          >
            <Plus className="mr-1.5 size-4" />
            Add card
          </Button>
        }
        renderBeforeBody={
          <>
            <QueryFilterError
              isError={isListError}
              error={listError}
              fallback="Failed to load fuel cards"
              onRetry={() => void refetchList()}
              isRetrying={isListFetching}
            />
            <QueryFilterPanel
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              open={filtersOpen}
            />
          </>
        }
      />

      <FuelCardFormDialog open={createOpen} onOpenChange={setCreateOpen} />
      <FuelCardFormDialog open={editOpen} onOpenChange={setEditOpen} card={editingCard} />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        contentClassName="sm:max-w-sm"
        title="Delete this fuel card?"
        description={
          <>
            {deletingCard?.nickname?.trim()
              ? `“${deletingCard.nickname}” `
              : `Card •••• ${deletingCard?.last4 ?? deletingCard?.card_number.slice(-4) ?? ""} `}
            and its holder history will be removed. This cannot be undone.
          </>
        }
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        variant="default"
        isPending={deleteMutation.isPending}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}

export default memo(FuelCardsTable);
