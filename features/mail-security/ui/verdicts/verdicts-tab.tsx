"use client";

import { useMemo, useState } from "react";

import { useEmailGrantsQuery } from "@/entities/email";
import {
  MAIL_SECURITY_ACTION_TAKEN_LABELS,
  MAIL_SECURITY_CATEGORY_LABELS,
  MAIL_SECURITY_LEVEL_LABELS,
  VerdictDetailSheet,
  useVerdictsQuery,
  useVerdictsQueryConfig,
} from "@/entities/mail-security";
import type { MailSecurityVerdictRead } from "@/shared/api/generated/models";
import { useDebouncedValue } from "@/shared/hooks";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { SearchField } from "@/shared/ui";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { withServerSortability } from "@/shared/ui/data-grid-table/server-sorting";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  activeFieldCount,
  rulesToFiltersParam,
  useUrlFilterRules,
  type FilterFieldOption,
} from "@/shared/ui/query-filters";

import { canActOnVerdict } from "../../lib/verdict-access";
import { splitVerdictRules, withVerdictParamFields } from "../../lib/verdict-filters";
import { VERDICT_SORT_FIELDS, getVerdictColumns } from "./verdict-columns";

/** URL keys of this tab — prefixed, the page's other tabs keep their own. */
const FILTERS_PARAM = "verdicts_filters";
const SORT_PARAM = "verdicts_sort";

const toOptions = (labels: Readonly<Record<string, string>>): FilterFieldOption[] =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));

const FILTER_OPTIONS: Record<string, FilterFieldOption[]> = {
  level: toOptions(MAIL_SECURITY_LEVEL_LABELS),
  action_taken: toOptions(MAIL_SECURITY_ACTION_TAKEN_LABELS),
};
const CATEGORY_OPTIONS = toOptions(MAIL_SECURITY_CATEGORY_LABELS);

/**
 * Settings › Mail security › Verdicts (spec §3): the verdict log —
 * `GET /mail-security/verdicts` on the AR invoices recipe (query-config,
 * URL filter rules, debounced search, server sort, load-more). The toolbar
 * carries the search alone; every filter — querykit fields plus the
 * `include_clean` / `category` / `connection_uuid` params — sits behind
 * Filters. Without `mail_security:read` the backend returns only the viewer's
 * own enforce-mode verdicts, so Mailbox and Mode show only with it. A row
 * opens the verdict sheet; its actions show only where this viewer may act
 * (own mailbox, or `mail_security:manage`).
 */
export function VerdictsTab() {
  const canReadOrg = useCan(PERMISSIONS.MAIL_SECURITY_READ);
  const canManage = useCan(PERMISSIONS.MAIL_SECURITY_MANAGE);
  const canUpdateOwn = useCan(PERMISSIONS.PERSONAL_INTEGRATION_UPDATE);

  const grants = useEmailGrantsQuery();
  const ownConnectionUuids = useMemo(
    () => new Set((grants.data ?? []).map((grant) => grant.uuid)),
    [grants.data],
  );
  const mailboxOptions = useMemo(
    () =>
      (grants.data ?? []).map((grant) => ({ value: grant.uuid, label: grant.authenticated_email })),
    [grants.data],
  );

  const { data: serverConfig, isLoading: isConfigLoading } = useVerdictsQueryConfig();
  const queryConfig = useMemo(
    () =>
      withVerdictParamFields(serverConfig, {
        mailboxes: mailboxOptions,
        categories: CATEGORY_OPTIONS,
      }),
    [serverConfig, mailboxOptions],
  );
  const { rules, setRules } = useUrlFilterRules(FILTERS_PARAM);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  const { filters, params } = useMemo(() => {
    const split = splitVerdictRules(rules);
    return { filters: rulesToFiltersParam(split.filterRules, serverConfig), params: split.params };
  }, [rules, serverConfig]);

  const { sorting, onSortingChange, sortParam } = useUrlTableSort(VERDICT_SORT_FIELDS, SORT_PARAM);
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim());

  const {
    rows,
    isLoading,
    isError,
    error,
    isFetching,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useVerdictsQuery({
    ...params,
    filters: filters ?? null,
    search: search || null,
    sort: sortParam ?? null,
  });

  const columns = useMemo(
    () =>
      withServerSortability(
        getVerdictColumns({ showOrgColumns: canReadOrg }),
        VERDICT_SORT_FIELDS,
        serverConfig?.sortable,
      ),
    [canReadOrg, serverConfig?.sortable],
  );

  const [openVerdict, setOpenVerdict] = useState<MailSecurityVerdictRead | null>(null);
  const canAct = openVerdict
    ? canActOnVerdict({
        connectionUuid: openVerdict.connection_uuid,
        ownConnectionUuids,
        canUpdateOwn,
        canManage,
      })
    : false;

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-3">
      <QueryFilterError
        isError={isError}
        error={error}
        fallback="Couldn't load the verdicts"
        onRetry={() => void refetch()}
        isRetrying={isFetching}
      />

      <div className="flex min-h-0 flex-1 flex-col">
        <DataGridTable
          tableId="mail-security-verdicts"
          autoHeight
          toolbarVariant="bar"
          compactLayout
          flushToolbar
          columns={columns}
          data={rows}
          getRowId={(row) => row.uuid}
          serverSorting={{ sorting, onSortingChange }}
          isLoading={isLoading}
          fetchNextPage={() => void fetchNextPage()}
          hasNextPage={Boolean(hasNextPage)}
          isFetchingNextPage={isFetchingNextPage}
          emptyState="No verdicts to show."
          onRowClick={setOpenVerdict}
          renderToolbarLeft={() => (
            <QueryFilterButton
              config={queryConfig}
              isLoading={isConfigLoading}
              activeCount={activeFieldCount(rules)}
              open={filtersOpen}
              onOpenChange={setFiltersOpen}
              className="size-9 shadow-none"
            />
          )}
          renderToolbarRight={() => (
            <SearchField
              value={searchInput}
              onChange={setSearchInput}
              aria-label="Search verdicts by sender or subject"
              placeholder="Sender or subject"
              className="w-[240px]"
            />
          )}
          renderBeforeBody={
            <QueryFilterPanel
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              options={FILTER_OPTIONS}
              open={filtersOpen}
            />
          }
        />
      </div>

      <VerdictDetailSheet
        verdictUuid={openVerdict?.uuid}
        open={openVerdict !== null}
        onOpenChange={(open) => {
          if (!open) setOpenVerdict(null);
        }}
        canAct={canAct}
      />
    </div>
  );
}
