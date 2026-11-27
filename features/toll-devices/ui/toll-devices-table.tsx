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
import { tollDevicesQueryConfig } from "@/shared/api/generated/toll-devices/toll-devices";
import type { TollDeviceRead, TollDeviceStatus } from "@/shared/api/generated/models";

import { useDeleteTollDeviceMutation } from "../hooks/use-toll-device-mutations";
import { useInfiniteTollDevicesQuery } from "../hooks/use-toll-devices-query";
import { TOLL_DEVICE_STATUS_LABELS, TOLL_DEVICE_STATUS_VALUES } from "../model/labels";
import { getTollDeviceColumns } from "./toll-devices-columns";
import { TollDeviceFormDialog } from "./toll-device-form-dialog";

/**
 * A field this board owns through another control, kept out of the toolbar's
 * quick filters — the toolbar's own status Select already drives it.
 * Two controls over one filter contradict each other; it stays available in
 * the panel.
 */
const TOLL_DEVICES_QUICK_FILTER_EXCLUDE = ["status"];
/** 36px square icon buttons of the design-refresh toolbar (matches fuel cards). */

export interface TollDevicesTableProps {
  /** Extra toolbar-end content — set in `app/`. */
  renderToolbarEnd?: ReactNode;
}

/**
 * The transponder registry — the toll twin of fuel cards, styled the same
 * way: a design-refresh bar toolbar over a gridded table whose rows open the
 * device's own detail page instead of a sheet.
 */
export function TollDevicesTable({ renderToolbarEnd }: TollDevicesTableProps = {}) {
  const router = useScopedRouter();

  const canCreate = useCan(PERMISSIONS.TOLL_DEVICE_CREATE);
  const canUpdate = useCan(PERMISSIONS.TOLL_DEVICE_UPDATE);
  const canDelete = useCan(PERMISSIONS.TOLL_DEVICE_DELETE);
  const [status, setStatus] = useState<TollDeviceStatus | "all">("all");
  const [createOpen, setCreateOpen] = useState(false);
  // The staged device outlives its dialog's close animation on purpose —
  // clearing it with `open` would blank the title/description mid-exit.
  const [editingDevice, setEditingDevice] = useState<TollDeviceRead | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deletingDevice, setDeletingDevice] = useState<TollDeviceRead | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "toll-devices",
    tollDevicesQueryConfig,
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
  } = useInfiniteTollDevicesQuery({
    status,
    filters,
  });

  const deleteMutation = useDeleteTollDeviceMutation();

  const columns = useMemo(
    () =>
      getTollDeviceColumns({
        canUpdate,
        canDelete,
        onEdit: (device) => {
          setEditingDevice(device);
          setEditOpen(true);
        },
        onDelete: (device) => {
          setDeletingDevice(device);
          setDeleteOpen(true);
        },
      }),
    [canUpdate, canDelete],
  );

  const handleDeleteConfirm = () => {
    if (!deletingDevice) return;
    deleteMutation.mutate(deletingDevice.uuid, {
      onSuccess: () => {
        showSuccessToast("Transponder deleted");
        setDeleteOpen(false);
      },
      onError: (error) =>
        showErrorToast(getApiErrorMessage(error, "Failed to delete the transponder")),
    });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DataGridTable
        tableId="toll-devices"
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
        onRowClick={(row) => router.push(`/tolls/devices/${row.uuid}`)}
        renderToolbarRight={() => (
          <Select value={status} onValueChange={(v) => setStatus(v as TollDeviceStatus | "all")}>
            <SelectTrigger
              className="h-9 w-[220px] rounded-[10px] border-line shadow-none"
              aria-label="Filter by status"
            >
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {TOLL_DEVICE_STATUS_VALUES.map((value) => (
                <SelectItem key={value} value={value}>
                  {TOLL_DEVICE_STATUS_LABELS[value]}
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
            exclude={TOLL_DEVICES_QUICK_FILTER_EXCLUDE}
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
            Add transponder
          </Button>
        }
        renderBeforeBody={
          <>
            <QueryFilterError
              isError={isListError}
              error={listError}
              fallback="Failed to load toll devices"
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

      <TollDeviceFormDialog open={createOpen} onOpenChange={setCreateOpen} />
      <TollDeviceFormDialog open={editOpen} onOpenChange={setEditOpen} device={editingDevice} />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        contentClassName="sm:max-w-sm"
        title="Delete this transponder?"
        description={
          <>
            {deletingDevice?.nickname?.trim()
              ? `“${deletingDevice.nickname}” `
              : `Transponder ${deletingDevice?.device_number ?? ""} `}
            and its mount history will be removed. This cannot be undone.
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

export default memo(TollDevicesTable);
