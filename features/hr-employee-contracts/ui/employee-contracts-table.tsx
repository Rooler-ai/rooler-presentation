"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus } from "lucide-react";

import {
  EMPLOYEE_CONTRACT_PARAM,
  EmployeePayTypeBadge,
  describeEmployeePay,
  useCommissionBasesQuery,
  type EmployeeTableExport,
} from "@/entities/employee";
import { accountingEmployeeContractsEmployeeContractsQueryConfig } from "@/shared/api/generated/accounting-employee-contracts/accounting-employee-contracts";
import type {
  CommissionBasisRead,
  EmployeeContractRead,
  ExportQuery,
} from "@/shared/api/generated/models";
import { useDebouncedValue, useUrlParam } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  ConfirmDialog,
  SearchField,
  TruncatedText,
  companyColumn,
  showApiErrorToast,
  showSuccessToast,
  toolbarIconButtonClass,
  useShowCompanyColumn,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { DataGridTable, type ColumnDef } from "@/shared/ui/data-grid-table";
import { IconDotsVertical } from "@/shared/ui/icons";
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

import { useActivateEmployeeContractMutation } from "../hooks/use-employee-contracts-mutations";
import {
  useEmployeeContractQuery,
  useInfiniteEmployeeContractsQuery,
} from "../hooks/use-employee-contracts-query";
import { contractAllows, employeeContractStatusPresentation } from "../model/status";
import {
  EmployeeContractFormDialog,
  type EmployeeContractFormDialogProps,
} from "./employee-contract-form-dialog";
import { EndEmployeeContractDialog } from "./end-employee-contract-dialog";

type RowActions = {
  onEdit: (contract: EmployeeContractRead) => void;
  onChangePay: (contract: EmployeeContractRead) => void;
  onActivate: (contract: EmployeeContractRead) => void;
  onEnd: (contract: EmployeeContractRead) => void;
  canCreate: boolean;
  canUpdate: boolean;
};

/** The row's "⋮": only what this contract's status and the viewer's rights allow; nothing = no button. */
function ContractRowMenu({
  contract,
  actions,
}: {
  contract: EmployeeContractRead;
  actions: RowActions;
}) {
  const allows = contractAllows(contract.status);
  const showEdit = actions.canUpdate && allows.edit;
  const showActivate = actions.canUpdate && allows.activate;
  const showEnd = actions.canUpdate && allows.end;
  // A pay change creates a contract and ends this one.
  const showChangePay = actions.canCreate && actions.canUpdate && allows.changePay;
  // An ended, expired or cancelled contract — or a viewer who may only read —
  // still opens: the same dialog, read-only, is where its terms and notes are.
  const showView = !showEdit;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Actions for contract ${contract.contract_number}`}
          className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-label-tertiary hover:text-label"
        >
          <IconDotsVertical className="size-4" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {showActivate ? (
          <DropdownMenuItem onSelect={() => actions.onActivate(contract)}>
            Activate
          </DropdownMenuItem>
        ) : null}
        {showChangePay ? (
          <DropdownMenuItem onSelect={() => actions.onChangePay(contract)}>
            Change pay
          </DropdownMenuItem>
        ) : null}
        {showEdit ? (
          <DropdownMenuItem onSelect={() => actions.onEdit(contract)}>Edit</DropdownMenuItem>
        ) : null}
        {showView ? (
          <DropdownMenuItem onSelect={() => actions.onEdit(contract)}>View</DropdownMenuItem>
        ) : null}
        {showEnd ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => actions.onEnd(contract)}>
              {allows.activate ? "Withdraw" : "End contract"}
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const getColumns = (
  actions: RowActions & {
    /** The selection spans several companies (`useShowCompanyColumn()`) — adds the Company column. */
    showCompany: boolean;
    /** The backend's commission bases — the words for what a commission is counted from. */
    bases: readonly CommissionBasisRead[] | undefined;
    /** One person's contracts (their page): the Employee column would repeat one name. */
    showEmployee: boolean;
  },
): ColumnDef<EmployeeContractRead>[] => [
  {
    id: "contract_number",
    accessorKey: "contract_number",
    header: "Contract #",
    cell: ({ row }) => <span className="text-sm font-medium">{row.original.contract_number}</span>,
    size: 130,
    minSize: 110,
  },
  ...(actions.showCompany ? [companyColumn<EmployeeContractRead>((row) => row.company)] : []),
  ...(actions.showEmployee
    ? [
        {
          id: "employee",
          header: "Employee",
          cell: ({ row }) => (
            <span className="text-sm font-medium">{row.original.employee.full_name || "—"}</span>
          ),
          size: 220,
          minSize: 160,
        } satisfies ColumnDef<EmployeeContractRead>,
      ]
    : []),
  {
    id: "pay_type",
    accessorKey: "pay_type",
    header: "Pay type",
    cell: ({ row }) => <EmployeePayTypeBadge payType={row.original.pay_type} />,
    size: 130,
    minSize: 110,
  },
  {
    id: "pay",
    header: "Pay",
    cell: ({ row }) => (
      <TruncatedText className="text-sm tabular-nums">
        {describeEmployeePay(row.original, actions.bases)}
      </TruncatedText>
    ),
    size: 250,
    minSize: 200,
  },
  {
    id: "status",
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => {
      const { label, accent } = employeeContractStatusPresentation(row.original.status);
      return (
        <span
          className={cn(
            "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
            accent,
          )}
        >
          {label}
        </span>
      );
    },
    size: 120,
    minSize: 100,
  },
  {
    id: "period",
    header: "Period",
    cell: ({ row }) => {
      const { start_date: start, end_date: end, days_left: daysLeft } = row.original;
      return (
        <div className="flex min-w-0 flex-col">
          <span className="text-sm">
            {formatDate(start)} – {end ? formatDate(end) : "open"}
          </span>
          {/* Only an active contract with an end date carries it. */}
          {typeof daysLeft === "number" ? (
            <span
              className={cn("text-xs", daysLeft <= 30 ? "text-status-red" : "text-label-tertiary")}
            >
              {daysLeft === 0
                ? "Ends today"
                : `${daysLeft} ${daysLeft === 1 ? "day" : "days"} left`}
            </span>
          ) : null}
        </div>
      );
    },
    size: 200,
    minSize: 180,
  },
  {
    id: "actions",
    header: "",
    enableHiding: false,
    cell: ({ row }) => <ContractRowMenu contract={row.original} actions={actions} />,
    size: 56,
    minSize: 56,
  },
];

type FormState = Pick<EmployeeContractFormDialogProps, "contract" | "intent">;

/**
 * Employee contracts — how an office employee is paid in one company — the
 * third tab of the Contracts page, beside driver and owner contracts. A
 * contract is never deleted: a pending one is withdrawn, an active one ended.
 */
export function EmployeeContractsTable({
  tableExport,
  employee = null,
}: {
  /** The toolbar Export, wired by the page; absent = no button. */
  tableExport?: EmployeeTableExport;
  /**
   * One person's contracts, current and past, for their own page: the list is
   * fixed to them, so it carries no filters, search or Employee column, and
   * "Add contract" starts on them.
   */
  employee?: { uuid: string; full_name?: string | null } | null;
} = {}) {
  const embedded = employee !== null;
  const [formOpen, setFormOpen] = useState(false);
  const [formState, setFormState] = useState<FormState>({ contract: null });
  const [activating, setActivating] = useState<EmployeeContractRead | null>(null);
  const [ending, setEnding] = useState<EmployeeContractRead | null>(null);

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "employee-contracts",
    accountingEmployeeContractsEmployeeContractsQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules("employee_contract_filters");
  const panelFilters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const filters = employee ? JSON.stringify({ "user.uuid": { $eq: employee.uuid } }) : panelFilters;
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  // Server-side search (contract number or the person's name), debounced.
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim());

  const {
    isError: isListError,
    error: listError,
    refetch: refetchList,
    isFetching: isListFetching,
    rows,
    total,
    isLoading,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useInfiniteEmployeeContractsQuery({
    filters,
    search: embedded ? undefined : search || undefined,
  });

  // The file follows the list: the panel's filters and the search.
  const exportQuery = useMemo<ExportQuery>(
    () => ({ filters: filters ?? null, search: search || null }),
    [filters, search],
  );
  const isNarrowed = rules.length > 0 || Boolean(search);

  const activateMutation = useActivateEmployeeContractMutation();

  // `?contract=<uuid>` — a link from elsewhere (the Employees list) opens that
  // contract's dialog on top of the list. The contract is read by itself: it
  // may be far down the list or filtered out of it.
  const [linkedUuid, setLinkedUuid] = useUrlParam(EMPLOYEE_CONTRACT_PARAM, {
    method: "replace",
    native: true,
  });
  const linked = useEmployeeContractQuery(embedded ? null : linkedUuid);
  useEffect(() => {
    if (!linkedUuid || !linked.isError) return;
    showApiErrorToast(linked.error, "This contract could not be opened.");
    setLinkedUuid(null);
  }, [linkedUuid, linked.isError, linked.error, setLinkedUuid]);
  const linkedContract = linkedUuid ? (linked.data ?? null) : null;

  const canCreate = useCan(PERMISSIONS.EMPLOYEE_CONTRACTS_CREATE);
  const canUpdate = useCan(PERMISSIONS.EMPLOYEE_CONTRACTS_UPDATE);

  const showCompany = useShowCompanyColumn();
  const { data: bases } = useCommissionBasesQuery();
  const columns = useMemo(
    () =>
      getColumns({
        onEdit: (contract) => {
          setFormState({ contract, intent: "edit" });
          setFormOpen(true);
        },
        onChangePay: (contract) => {
          setFormState({ contract, intent: "change-pay" });
          setFormOpen(true);
        },
        onActivate: setActivating,
        onEnd: setEnding,
        canCreate,
        canUpdate,
        showCompany,
        bases,
        showEmployee: !embedded,
      }),
    [canCreate, canUpdate, showCompany, bases, embedded],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DataGridTable
        tableId={embedded ? "employee-contracts-of-person" : "employee-contracts"}
        autoHeight
        toolbarVariant="bar"
        compactLayout
        flushToolbar
        // Same bar as the Driver and Owner contracts tabs beside it.
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        onExportAll={embedded ? undefined : tableExport?.onExportAll}
        isExportDisabled={tableExport?.isExportDisabled}
        exportQuery={exportQuery}
        exportRowCount={isNarrowed ? (isLoading ? null : total) : undefined}
        renderToolbarLeft={() =>
          embedded ? null : (
            <QueryQuickFilters config={queryConfig} rules={rules} onChange={setRules} />
          )
        }
        renderToolbarRight={() =>
          embedded ? null : (
            <SearchField
              value={searchInput}
              onChange={setSearchInput}
              aria-label="Search employee contracts"
              placeholder="Name or contract #"
              className="w-[240px]"
            />
          )
        }
        renderToolbarEnd={
          embedded ? undefined : (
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
        renderToolbarAfterSettings={
          canCreate ? (
            <Button
              className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
              onClick={() => {
                setFormState({ contract: null });
                setFormOpen(true);
              }}
            >
              <Plus className="mr-1.5 size-4" />
              {embedded ? "Add contract" : "Add employee contract"}
            </Button>
          ) : null
        }
        renderBeforeBody={
          <>
            <QueryFilterError
              isError={isListError}
              error={listError}
              fallback="Failed to load employee contracts"
              onRetry={() => void refetchList()}
              isRetrying={isListFetching}
            />
            {embedded ? null : (
              <QueryFilterPanel
                config={queryConfig}
                rules={rules}
                onChange={setRules}
                open={filtersOpen}
              />
            )}
          </>
        }
        emptyState={
          <p className="py-8 text-center text-sm text-label-tertiary">
            {embedded
              ? "No contract yet — with a contract this person can be put on a payroll run each month."
              : "No employee contracts yet — with a contract a person can be put on a payroll run each month."}
          </p>
        }
      />

      {/* A row's own action wins over the link; closing either clears the link. */}
      <EmployeeContractFormDialog
        open={formOpen || linkedContract !== null}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setLinkedUuid(null);
        }}
        {...(formOpen || !linkedContract
          ? formState
          : { contract: linkedContract, intent: "edit" })}
        employee={employee}
      />

      <EndEmployeeContractDialog contract={ending} onClose={() => setEnding(null)} />

      <ConfirmDialog
        open={activating !== null}
        onOpenChange={(open) => {
          if (!open) setActivating(null);
        }}
        title={<>Activate contract {activating?.contract_number}?</>}
        description={
          <>
            It becomes the active contract of {activating?.employee.full_name ?? "this person"} in{" "}
            {activating?.company.name ?? "this company"}. An active contract they already have there
            ends the day before this one starts.
          </>
        }
        confirmLabel="Activate"
        variant="default"
        onConfirm={() => {
          if (!activating) return;
          activateMutation.mutate(activating.uuid, {
            onSuccess: () => showSuccessToast("Contract activated."),
            onError: (error) => showApiErrorToast(error),
          });
          setActivating(null);
        }}
      />
    </div>
  );
}
