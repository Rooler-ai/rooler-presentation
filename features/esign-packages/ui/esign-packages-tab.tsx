"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import {
  ESIGN_PACKAGE_STATUS,
  esignPackageStatusMeta,
  esignStatusFilterJson,
  EsignStatusSelect,
  EsignSubmittedToolbar,
  PACKAGE_COMPANY_PARAM,
  PACKAGE_PARAM,
  useEsignStats,
} from "@/entities/esign";
import type { EsignBoardPackageRead } from "@/shared/api/generated/models";
import { useDebouncedValue } from "@/shared/hooks";
import { DataGridTable, useScopedRouter, useShowCompanyColumn } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { QueryFilterError } from "@/shared/ui/query-filters";

import {
  useEsignPackage,
  useEsignPackages,
  useEsignPackagesQueryConfig,
} from "../hooks/use-esign-packages";
import { getPackageColumns, PackageRowsContext } from "./package-columns";
import { PackageDetails } from "./package-details";

/** `by_status` keys in the order of a package's life (stats always send all seven). */
const STATUS_ORDER = Object.keys(ESIGN_PACKAGE_STATUS).filter((s) => s !== "draft");

/** "All packages" and one option per status, each with its count from the stats' `by_status`. */
function PackageStatusSelect({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (status: string | null) => void;
}) {
  const { data: stats } = useEsignStats();
  const options = STATUS_ORDER.map((key) => ({
    value: key,
    label: esignPackageStatusMeta(key).label,
    count: stats?.by_status?.[key],
  }));
  return (
    <EsignStatusSelect
      value={value}
      onChange={onChange}
      allLabel="All packages"
      allCount={stats?.packages_total}
      options={options}
    />
  );
}

/**
 * E-sign › Submitted › Packages: the toolbar (`toolbarStart` — the page's
 * Packages | Documents switch — then search and the status dropdown), and
 * every package of the selected companies in the server's order — a row opens
 * its documents, notices, actions and history. Under several selected
 * companies each row names its company (doc 12 §2.22); the actions stay on
 * the row's company.
 *
 * `?package={uuid}` (a document's link, `&package_company=` from a
 * multi-company list) opens that one package instead, with a way back to the
 * whole list.
 */
export function EsignPackagesTab({ toolbarStart }: { toolbarStart?: ReactNode }) {
  const searchParams = useSearchParams();
  const packageUuid = searchParams.get(PACKAGE_PARAM);
  if (packageUuid) {
    return (
      <SinglePackage
        // A new package starts its own open set (seeded open).
        key={packageUuid}
        packageUuid={packageUuid}
        companyUuid={searchParams.get(PACKAGE_COMPANY_PARAM)}
      />
    );
  }
  return <PackagesList toolbarStart={toolbarStart} />;
}

/** The open rows of a package grid, by uuid, and the context its chevron cells read. */
function useOpenRows(initial: Record<string, boolean> = {}) {
  const [open, setOpen] = useState<Record<string, boolean>>(initial);
  const toggle = useCallback(
    (uuid: string) => setOpen((prev) => ({ ...prev, [uuid]: !prev[uuid] })),
    [],
  );
  const context = useMemo(
    () => ({ isOpen: (uuid: string) => Boolean(open[uuid]), toggle }),
    [open, toggle],
  );
  return { open, toggle, context };
}

const renderDetails = (row: EsignBoardPackageRead) => <PackageDetails row={row} />;

function SinglePackage({
  packageUuid,
  companyUuid,
}: {
  packageUuid: string;
  companyUuid: string | null;
}) {
  const router = useScopedRouter();
  const pathname = usePathname();
  const showCompany = useShowCompanyColumn();
  const rows = useOpenRows({ [packageUuid]: true });
  const columns = useMemo(() => getPackageColumns({ showCompany }), [showCompany]);
  const {
    data: row,
    isPending,
    isError,
    error,
    refetch,
    isFetching,
  } = useEsignPackage(packageUuid, companyUuid);

  return (
    <PackageRowsContext.Provider value={rows.context}>
      <DataGridTable
        tableId="esign-package"
        columns={columns}
        data={row ? [row] : []}
        getRowId={(r) => r.uuid}
        isLoading={isPending}
        autoHeight
        virtualized={false}
        hideViewOptions
        renderToolbar={() => (
          <div className="pb-2">
            <Button
              type="button"
              variant="outline"
              className="h-9 rounded-xl border-line shadow-none"
              onClick={() => router.replace(pathname)}
            >
              Show all packages
            </Button>
          </div>
        )}
        // Under an error the QueryFilterError says it; the empty line would repeat it.
        emptyState={isError ? "" : "The package couldn’t be found."}
        renderExpandedRow={renderDetails}
        expandedRowIds={rows.open}
        onRowClick={(r) => rows.toggle(r.uuid)}
        renderBeforeBody={
          <QueryFilterError
            isError={isError}
            error={error}
            fallback="Couldn't load the package"
            onRetry={() => void refetch()}
            isRetrying={isFetching}
          />
        }
      />
    </PackageRowsContext.Provider>
  );
}

function PackagesList({ toolbarStart }: { toolbarStart?: ReactNode }) {
  const [status, setStatus] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search.trim());
  const showCompany = useShowCompanyColumn();
  const rows = useOpenRows();
  const columns = useMemo(() => getPackageColumns({ showCompany }), [showCompany]);

  const { data: config } = useEsignPackagesQueryConfig();
  // Until the config answers, assume the documented fields; then follow it.
  const canFilterStatus = !config || Boolean(config.filterable?.status);
  const canSearch = !config || (config.searchable?.length ?? 0) > 0;

  const list = useEsignPackages({
    filters: canFilterStatus ? esignStatusFilterJson(status) : undefined,
    search: canSearch ? debouncedSearch : undefined,
  });
  const isFiltered = Boolean(debouncedSearch) || status !== null;

  return (
    <PackageRowsContext.Provider value={rows.context}>
      {/* Figma 6431:113583: the switch on the left, search and status on the right. */}
      <DataGridTable
        tableId="esign-packages"
        columns={columns}
        data={list.rows}
        getRowId={(row) => row.uuid}
        isLoading={list.isPending}
        fetchNextPage={() => void list.fetchNextPage()}
        hasNextPage={list.hasNext}
        isFetchingNextPage={list.isFetchingNextPage}
        autoHeight
        estimatedRowHeight={60}
        emptyState={
          isFiltered ? "No packages match. Try another status or search." : "No packages sent yet."
        }
        renderExpandedRow={renderDetails}
        expandedRowIds={rows.open}
        onRowClick={(row) => rows.toggle(row.uuid)}
        // Its own row, not the grid's toolbar (Figma 6431:113583 has no
        // settings): it wraps on a phone — the switch, then search and status.
        hideViewOptions
        renderToolbar={() => (
          <EsignSubmittedToolbar
            start={toolbarStart}
            search={canSearch ? search : undefined}
            onSearchChange={setSearch}
            searchLabel="Search packages"
            status={
              canFilterStatus ? <PackageStatusSelect value={status} onChange={setStatus} /> : null
            }
          />
        )}
        renderBeforeBody={
          <QueryFilterError
            isError={list.isError}
            error={list.error}
            fallback="Couldn't load the packages"
            onRetry={() => void list.refetch()}
            isRetrying={list.isFetching}
          />
        }
      />
    </PackageRowsContext.Provider>
  );
}
