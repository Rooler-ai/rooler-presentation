"use client";

import { useMemo, useState } from "react";

import { SITE_ROLES, useSitesQuery, type SiteRead, type SiteRole } from "@/entities/site";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  ConfirmDialog,
  DataGridTable,
  PillTabs,
  SegmentedControl,
  showApiErrorToast,
  showSuccessToast,
  useShowCompanyColumn,
  type PillTabItem,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { IconPlus } from "@/shared/ui/icons";
import { SettingsPageHeader } from "@/shared/ui/settings-page";

import { useDeleteSiteMutation } from "../hooks/use-site-mutations";
import { SiteFormDialog } from "./site-form-dialog";
import { getSiteColumns } from "./sites-columns";

type DialogState = { open: false } | { open: true; site: SiteRead | null };
type RoleFilter = SiteRole | "all";
type ActiveFilter = "active" | "inactive" | "all";

const ROLE_TABS: readonly PillTabItem<RoleFilter>[] = [
  { value: "all", label: "All roles" },
  ...SITE_ROLES.map((info) => ({ value: info.value, label: info.label })),
];

const ACTIVE_OPTIONS: ReadonlyArray<{ value: ActiveFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

const ACTIVE_PARAM: Record<ActiveFilter, boolean | undefined> = {
  all: undefined,
  active: true,
  inactive: false,
};

/**
 * Administration › Sites: every selected company's yards, home terminals,
 * shops, OSHA establishments and offices — one list, each site with its roles.
 * Reading needs any of truck / trailer / driver / company config / claim read
 * (the route guard); adding, editing and deleting need `company_config:update`.
 */
export function CompanySitesPage() {
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");
  const [activeFilter, setActiveFilter] = useState<ActiveFilter>("all");
  const query = useSitesQuery({
    role: roleFilter === "all" ? undefined : roleFilter,
    active: ACTIVE_PARAM[activeFilter],
  });
  const canEdit = useCan(PERMISSIONS.COMPANY_CONFIG_UPDATE);
  const showCompany = useShowCompanyColumn();
  const remove = useDeleteSiteMutation();
  const [dialog, setDialog] = useState<DialogState>({ open: false });
  const [deleteTarget, setDeleteTarget] = useState<SiteRead | null>(null);

  const columns = useMemo(
    () =>
      getSiteColumns({
        canEdit,
        showCompany,
        isMutating: remove.isPending,
        onEdit: (site) => setDialog({ open: true, site }),
        onDelete: setDeleteTarget,
      }),
    [canEdit, showCompany, remove.isPending],
  );

  const confirmDelete = () => {
    if (!deleteTarget) return;
    remove.mutate(deleteTarget.uuid, {
      onSuccess: () => {
        showSuccessToast("Site deleted.");
        setDeleteTarget(null);
      },
      onError: (error) => showApiErrorToast(error, "Couldn't delete the site."),
    });
  };

  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4">
      <SettingsPageHeader
        title="Sites"
        description="Each company's yards, home terminals, shops, OSHA establishments and offices. One place can do several jobs."
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PillTabs
          items={ROLE_TABS}
          value={roleFilter}
          onChange={setRoleFilter}
          ariaLabel="Filter by role"
          className="max-w-full overflow-x-auto"
        />
        <SegmentedControl
          value={activeFilter}
          onValueChange={setActiveFilter}
          options={ACTIVE_OPTIONS}
          ariaLabel="Filter by status"
        />
      </div>
      {query.isError ? (
        <CompactErrorFallback
          message="Couldn't load the sites."
          onRetry={() => void query.refetch()}
        />
      ) : (
        <DataGridTable
          tableId="company-sites"
          autoHeight
          columns={columns}
          data={query.data ?? []}
          getRowId={(row) => row.uuid}
          isLoading={query.isPending}
          renderToolbarAfterSettings={
            canEdit ? (
              <Button className="h-8" onClick={() => setDialog({ open: true, site: null })}>
                <IconPlus className="mr-1.5 size-4" /> New site
              </Button>
            ) : undefined
          }
        />
      )}

      {dialog.open ? (
        <SiteFormDialog
          key={dialog.site?.uuid ?? "new"}
          site={dialog.site}
          open
          onOpenChange={(open) => {
            if (!open) setDialog({ open: false });
          }}
        />
      ) : null}

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete this site?"
        description={
          <>
            <span className="font-medium text-label">{deleteTarget?.name ?? ""}</span> leaves the
            lists. Drivers and units that point at it lose it; work orders and the OSHA log keep it.
          </>
        }
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={remove.isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
