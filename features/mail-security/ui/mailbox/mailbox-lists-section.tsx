"use client";

import { useMemo, useState } from "react";

import {
  useCreateMailboxListEntryMutation,
  useDeleteMailboxListEntryMutation,
  useMailboxListEntriesQuery,
  useMailboxListsQueryConfig,
} from "@/entities/mail-security";
import type { MailSecurityListEntryRead } from "@/shared/api/generated/models";
import { useDebouncedValue } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ConfirmDialog, SearchField, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { IconInfoCircle, IconPlus } from "@/shared/ui/icons";
import {
  QueryFilterButton,
  QueryFilterPanel,
  activeFieldCount,
  rulesToFiltersParam,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";
import { SettingsSection, SettingsSectionNotice } from "@/shared/ui/settings-page";

import { getListEntryColumns } from "../lists/list-entry-columns";
import { ListEntryDialog } from "../lists/list-entry-dialog";

/** Newest first — the list's only order. */
const MAILBOX_LIST_SORT = "created_at:desc";

/** Its own `?…=` key: the verdicts and organization tabs share this URL. */
const MAILBOX_LIST_FILTERS_PARAM = "mailboxListFilters";

/**
 * A mailbox's personal lists — senders and domains approved or blocked for this
 * mailbox only (`GET /mail-security/mailboxes/{uuid}/lists`, querykit). The
 * toolbar holds the search; everything else is behind Filters. Add entry and
 * delete need `personal_integration:update`; delete confirms first.
 */
export function MailboxListsSection({ connectionUuid }: { connectionUuid: string }) {
  const canEdit = useCan(PERMISSIONS.PERSONAL_INTEGRATION_UPDATE);

  const { data: queryConfig, isLoading: isConfigLoading } =
    useMailboxListsQueryConfig(connectionUuid);
  const { rules, setRules } = useUrlFilterRules(MAILBOX_LIST_FILTERS_PARAM);
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput.trim());

  const list = useMailboxListEntriesQuery(connectionUuid, {
    filters,
    search: debouncedSearch || undefined,
    sort: MAILBOX_LIST_SORT,
  });

  const [dialogOpen, setDialogOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<MailSecurityListEntryRead | null>(null);
  const create = useCreateMailboxListEntryMutation(connectionUuid);
  const remove = useDeleteMailboxListEntryMutation(connectionUuid);

  const columns = useMemo(
    () =>
      getListEntryColumns({
        delete: canEdit ? { isDeleting: remove.isPending, onDelete: setPendingDelete } : undefined,
      }),
    [canEdit, remove.isPending],
  );

  const onConfirmDelete = () => {
    if (!pendingDelete) return;
    remove.mutate(pendingDelete.uuid, {
      onSuccess: () => {
        showSuccessToast("Entry removed.");
        setPendingDelete(null);
      },
    });
  };

  return (
    <>
      <SettingsSection
        id="mail-security-mailbox-lists"
        title="Approved and blocked senders"
        description="Senders and domains you trust or block for this mailbox only."
        action={
          canEdit ? (
            <Button
              type="button"
              variant="outline"
              className="h-9 gap-1.5 rounded-xl border-line bg-surface px-4 text-primary [&_svg]:size-4"
              onClick={() => setDialogOpen(true)}
            >
              <IconPlus />
              Add entry
            </Button>
          ) : null
        }
        notice={
          <SettingsSectionNotice icon={<IconInfoCircle className="text-label-tertiary" />}>
            A sender your organization blocks stays blocked, even if you approve it. Approving only
            silences warnings about unknown or lookalike senders — dangerous links and files are
            always flagged.
          </SettingsSectionNotice>
        }
        bodyClassName="p-3"
      >
        {list.isError ? (
          <CompactErrorFallback
            message="Couldn't load your approved and blocked senders."
            onRetry={() => void list.refetch()}
          />
        ) : (
          <DataGridTable
            tableId="mail-security-mailbox-lists"
            autoHeight
            columns={columns}
            data={list.rows}
            getRowId={(row) => row.uuid}
            isLoading={list.isLoading}
            fetchNextPage={() => void list.fetchNextPage()}
            hasNextPage={Boolean(list.hasNextPage)}
            isFetchingNextPage={list.isFetchingNextPage}
            emptyState={
              rules.length > 0 || debouncedSearch
                ? "No entries match."
                : "No approved or blocked senders yet."
            }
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
                aria-label="Search senders"
                className="w-[240px]"
              />
            )}
            renderBeforeBody={
              <QueryFilterPanel
                config={queryConfig}
                rules={rules}
                onChange={setRules}
                open={filtersOpen}
              />
            }
            toolbarVariant="bar"
            flushToolbar
            compactLayout
          />
        )}
      </SettingsSection>

      {dialogOpen ? (
        <ListEntryDialog
          create={create}
          open
          onOpenChange={(open) => {
            if (!open) setDialogOpen(false);
          }}
        />
      ) : null}
      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open && !remove.isPending) setPendingDelete(null);
        }}
        title="Remove this entry?"
        description={
          pendingDelete
            ? `${pendingDelete.value} will no longer be ${
                pendingDelete.list === "block" ? "blocked" : "approved"
              } for this mailbox.`
            : undefined
        }
        confirmLabel="Remove"
        pendingLabel="Removing…"
        isPending={remove.isPending}
        onConfirm={onConfirmDelete}
      />
    </>
  );
}
