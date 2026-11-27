"use client";

import { useMemo, useState } from "react";

import { employeeContractHref, type EmployeeTableExport } from "@/entities/employee";
import { memberStatusPresentation } from "@/entities/member";
import { hrEmployeesEmployeesQueryConfig } from "@/shared/api/generated/hr-employees/hr-employees";
import type { EmployeeRead, ExportQuery } from "@/shared/api/generated/models";
import { useDebouncedValue } from "@/shared/hooks";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import { formatDate, titleCase } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { HoverPrefetchLink, ScopedLink, SearchField, toolbarIconButtonClass } from "@/shared/ui";
import { DataGridTable, type ColumnDef } from "@/shared/ui/data-grid-table";
import {
  withServerSortability,
  type SortFieldMap,
} from "@/shared/ui/data-grid-table/server-sorting";
import { IconEdit02, IconPlus } from "@/shared/ui/icons";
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

import { useInfiniteEmployeesQuery } from "../hooks/use-employees-query";
import { employmentTypeLabel } from "../lib/employee-form.schema";
import { EmployeeEditDialog } from "./employee-edit-dialog";

/** "Dispatch", "Dispatch +2" — the first name and how many more; the full list on hover. */
const NameList = ({ items }: { items: readonly { name: string }[] | undefined }) => {
  const [first, ...rest] = items ?? [];
  if (!first) return <span className="text-sm text-label-tertiary">—</span>;
  return (
    <span className="text-sm" title={(items ?? []).map((item) => item.name).join(", ")}>
      {first.name}
      {rest.length ? <span className="text-label-tertiary"> +{rest.length}</span> : null}
    </span>
  );
};

/** column.id → the backend's sort field; only those `query-config.sortable` lists are offered. */
const EMPLOYEE_SORT_FIELDS: SortFieldMap = {
  employee: "user.first_name",
  role: "role_obj.name",
  hire_date: "hire_date",
  status: "status",
};

type RowActions = {
  onEdit: (employee: EmployeeRead) => void;
  /** Absent = the viewer cannot create contracts (or the page does not offer it): the Contract cell then only shows. */
  onAddContract?: (employee: EmployeeRead) => void;
  canUpdate: boolean;
  /** `employee_contracts:read` — without it the backend sends `contracts: null`, and the column is left out. */
  showPay: boolean;
};

const getColumns = (actions: RowActions): ColumnDef<EmployeeRead>[] => [
  {
    id: "employee",
    accessorFn: (row) => row.full_name ?? "",
    header: "Employee",
    cell: ({ row }) => (
      <HoverPrefetchLink
        href={`/hr/employees/${row.original.uuid}`}
        className="truncate text-sm font-medium text-label hover:text-primary hover:underline"
      >
        {row.original.full_name || "Open"}
      </HoverPrefetchLink>
    ),
    size: 220,
    minSize: 160,
  },
  ...(actions.showPay
    ? [
        {
          id: "contract",
          header: "Contract",
          cell: ({ row }) => {
            // The active contracts come with the row (`contracts`), one per
            // company — a person in two companies has two.
            const contracts = row.original.contracts ?? [];
            if (contracts.length === 0) {
              const add = actions.onAddContract;
              if (!add) return <span className="text-sm text-label-tertiary">—</span>;
              // A dash at rest, the action when the cell is hovered or focused — both in
              // one grid cell, so the row does not change width or height.
              return (
                <button
                  type="button"
                  onClick={() => add(row.original)}
                  aria-label={`Add a contract for ${row.original.full_name || "this employee"}`}
                  className="group/add grid w-full cursor-pointer items-center py-1 text-left text-sm"
                >
                  <span className="col-start-1 row-start-1 text-label-tertiary group-hover/add:invisible group-focus-visible/add:invisible">
                    —
                  </span>
                  <span className="invisible col-start-1 row-start-1 inline-flex items-center gap-1 font-medium text-primary group-hover/add:visible group-focus-visible/add:visible">
                    <IconPlus className="size-4" aria-hidden />
                    Add contract
                  </span>
                </button>
              );
            }
            return (
              <div className="flex flex-wrap gap-x-2 gap-y-0.5">
                {contracts.map((contract) => (
                  <ScopedLink
                    key={contract.uuid}
                    href={employeeContractHref(contract.uuid)}
                    title={contract.company.name}
                    className="text-sm font-medium text-primary hover:underline"
                  >
                    {contract.contract_number}
                  </ScopedLink>
                ))}
              </div>
            );
          },
          size: 170,
          minSize: 130,
        } satisfies ColumnDef<EmployeeRead>,
      ]
    : []),
  {
    id: "role",
    accessorFn: (row) => row.role.name,
    header: "Role",
    cell: ({ row }) => (
      <span className="text-sm text-label-secondary">{titleCase(row.original.role.name)}</span>
    ),
    size: 140,
    minSize: 110,
  },
  {
    id: "departments",
    header: "Department",
    cell: ({ row }) => <NameList items={row.original.departments} />,
    size: 160,
    minSize: 120,
  },
  {
    id: "companies",
    header: "Company",
    cell: ({ row }) => <NameList items={row.original.companies} />,
    size: 180,
    minSize: 140,
  },
  {
    id: "employment_type",
    header: "Employment",
    cell: ({ row }) => (
      <span className="text-sm">{employmentTypeLabel(row.original.employment_type)}</span>
    ),
    size: 130,
    minSize: 110,
  },
  {
    id: "hire_date",
    accessorFn: (row) => row.hire_date ?? "",
    header: "Hire date",
    cell: ({ row }) => (
      <div className="flex flex-col">
        <span className="text-sm">{formatDate(row.original.hire_date)}</span>
        {row.original.left_on ? (
          <span className="text-xs text-label-tertiary">
            Left {formatDate(row.original.left_on)}
          </span>
        ) : null}
      </div>
    ),
    size: 140,
    minSize: 120,
  },
  {
    id: "status",
    accessorFn: (row) => row.status,
    header: "Status",
    cell: ({ row }) => {
      const { label, color } = memberStatusPresentation(row.original.status);
      return (
        <span className="inline-flex items-center gap-1.5 text-sm">
          <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: color }} />
          {label}
        </span>
      );
    },
    size: 120,
    minSize: 100,
  },
  ...(actions.canUpdate
    ? [
        {
          id: "actions",
          header: "",
          enableHiding: false,
          cell: ({ row }) => (
            <button
              type="button"
              aria-label={`Edit ${row.original.full_name || "this employee"}`}
              title="Edit"
              onClick={() => actions.onEdit(row.original)}
              className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-label-tertiary hover:text-label"
            >
              <IconEdit02 className="size-4" aria-hidden />
            </button>
          ),
          size: 56,
          minSize: 56,
        } satisfies ColumnDef<EmployeeRead>,
      ]
    : []),
];

/**
 * HR → Employees: every member of the organization who is not a driver, with
 * the employment facts the member directory does not hold — position and hire
 * date — and, for a viewer who may see contracts, how each is paid.
 */
export function EmployeesTable({
  onAddContract,
  tableExport,
}: {
  /**
   * Offer "Add contract" in the Contract cell of a person who has none. The contract dialog is another feature's,
   * so the page that composes the two passes this — and only when the viewer
   * may create contracts.
   */
  onAddContract?: (employee: EmployeeRead) => void;
  /** The toolbar Export, wired by the page; absent = no button. */
  tableExport?: EmployeeTableExport;
}) {
  const [editing, setEditing] = useState<EmployeeRead | null>(null);

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "hr-employees",
    hrEmployeesEmployeesQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules("employee_filters");
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim());
  const { sorting, onSortingChange, sortParam } = useUrlTableSort(
    EMPLOYEE_SORT_FIELDS,
    "employee_sort",
  );

  const {
    rows,
    total,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useInfiniteEmployeesQuery({ filters, sort: sortParam, search: search || undefined });

  /* The file follows the list: its filters and search, and the sort — which
     this export reads from `query.params.sort` (the backend's own rule for the
     hire date sort). */
  const exportQuery = useMemo<ExportQuery>(
    () => ({
      filters: filters ?? null,
      search: search || null,
      ...(sortParam ? { params: { sort: sortParam } } : {}),
    }),
    [filters, search, sortParam],
  );
  const isNarrowed = rules.length > 0 || Boolean(search);

  const canUpdate = useCan(PERMISSIONS.EMPLOYEE_UPDATE);
  const showPay = useCan(PERMISSIONS.EMPLOYEE_CONTRACTS_READ);

  const columns = useMemo(
    () =>
      withServerSortability(
        getColumns({ onEdit: setEditing, onAddContract, canUpdate, showPay }),
        EMPLOYEE_SORT_FIELDS,
        queryConfig?.sortable,
      ),
    [onAddContract, canUpdate, showPay, queryConfig?.sortable],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DataGridTable
        tableId="hr-employees"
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
        serverSorting={{ sorting, onSortingChange }}
        onExportAll={tableExport?.onExportAll}
        isExportDisabled={tableExport?.isExportDisabled}
        exportQuery={exportQuery}
        exportRowCount={isNarrowed ? (isLoading ? null : total) : undefined}
        renderToolbarLeft={() => (
          <QueryQuickFilters config={queryConfig} rules={rules} onChange={setRules} />
        )}
        renderToolbarRight={() => (
          <SearchField
            value={searchInput}
            onChange={setSearchInput}
            aria-label="Search employees"
            className="w-[240px]"
          />
        )}
        renderToolbarEnd={
          <QueryFilterButton
            config={queryConfig}
            isLoading={isConfigLoading}
            activeCount={activeFieldCount(rules)}
            open={filtersOpen}
            onOpenChange={setFiltersOpen}
            className={toolbarIconButtonClass}
          />
        }
        renderBeforeBody={
          <>
            <QueryFilterError
              isError={isError}
              error={error}
              fallback="Failed to load employees"
              onRetry={() => void refetch()}
              isRetrying={isFetching}
            />
            <QueryFilterPanel
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              open={filtersOpen}
            />
          </>
        }
        emptyState={
          <p className="py-8 text-center text-sm text-label-tertiary">
            {search || rules.length ? "No employees match." : "No employees yet."}
          </p>
        }
      />

      <EmployeeEditDialog employee={editing} onClose={() => setEditing(null)} />
    </div>
  );
}
