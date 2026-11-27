"use client";

import { useMemo, useState } from "react";

import {
  useCreateOrgListEntryMutation,
  useDeleteOrgListEntryMutation,
  useOrgListEntriesQuery,
  useOrgListsQueryConfig,
  useSeedPartnerEntriesMutation,
} from "@/entities/mail-security";
import type { MailSecurityListEntryRead } from "@/shared/api/generated/models";
import { useDebouncedValue } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ConfirmDialog, SearchField, showSuccessToast, toolbarIconButtonClass } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { IconInfoCircle, IconPlus, IconUserCheck01 } from "@/shared/ui/icons";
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

/** Own URL key: the Verdicts / Mailbox tabs share this route and their own `?filters=`. */
const ORG_LIST_FILTERS_PARAM = "org_list_filters";
const ORG_LIST_SORT = "created_at:desc";

const PARTNER_SEED_HINT =
  "Added from your brokers, vendors and contacts — remove the broker or vendor instead.";

/** A partner entry is managed through its broker / vendor / contact. */
const partnerSeedHint = (entry: MailSecurityListEntryRead) =>
  entry.source === "partner_seed" ? PARTNER_SEED_HINT : null;

/**
 * The organization's approve / block lists (`GET /mail-security/lists`, querykit):
 * search in the toolbar, everything else behind Filters, newest first. With
 * `mail_security:manage`: Add entry, remove (confirmed; a `partner_seed` row
 * can't be removed here) and "Trust my brokers, vendors and contacts"
 * (`POST /lists/seed-partners`, also run nightly).
 */
export function OrgListsSection() {
  const canManage = useCan(PERMISSIONS.MAIL_SECURITY_MANAGE);
  const { data: queryConfig, isLoading: isConfigLoading } = useOrgListsQueryConfig();
  const { rules, setRules } = useUrlFilterRules(ORG_LIST_FILTERS_PARAM);
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim()) || undefined;

  const list = useOrgListEntriesQuery({ filters, search, sort: ORG_LIST_SORT });
  const [addOpen, setAddOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<MailSecurityListEntryRead | null>(null);
  const create = useCreateOrgListEntryMutation();
  const remove = useDeleteOrgListEntryMutation();
  const columns = useMemo(
    () =>
      getListEntryColumns({
        delete: canManage
          ? {
              isDeleting: remove.isPending,
              onDelete: setPendingDelete,
              deleteDisabledHint: partnerSeedHint,
            }
          : undefined,
      }),
    [canManage, remove.isPending],
  );
  const seed = useSeedPartnerEntriesMutation();

  const onSeed = () =>
    seed.mutate(undefined, {
      onSuccess: ({ inserted, deleted, total }) =>
        showSuccessToast(
          `Trusted partners updated: ${inserted} added, ${deleted} removed, ${total} in total.`,
        ),
    });

  const onConfirmDelete = () => {
    if (!pendingDelete) return;
    remove.mutate(pendingDelete.uuid, {
      onSuccess: () => {
        showSuccessToast("Entry removed.");
        setPendingDelete(null);
      },
      onError: () => setPendingDelete(null),
    });
  };

  return (
    <SettingsSection
      id="mail-security-org-lists"
      title="Organization lists"
      description="Senders and domains approved or blocked for everyone in the organization."
      action={
        canManage ? (
          <>
            <Button
              type="button"
              variant="outline"
              className="h-9 rounded-[10px] px-3"
              onClick={onSeed}
              disabled={seed.isPending}
            >
              <IconUserCheck01 className="size-4" />
              Trust my brokers, vendors and contacts
            </Button>
            <Button
              type="button"
              className="h-9 rounded-[10px] px-3"
              onClick={() => setAddOpen(true)}
            >
              <IconPlus className="size-4" />
              Add entry
            </Button>
          </>
        ) : null
      }
      notice={
        <div className="flex flex-col gap-2">
          <SettingsSectionNotice icon={<IconInfoCircle className="text-label-tertiary" />}>
            An organization block beats a personal approval. Approvals only silence unknown or
            lookalike sender warnings — never dangerous links or files.
          </SettingsSectionNotice>
          {canManage ? (
            <p className="px-1 text-xs leading-[18px] text-label-secondary">
              Trusting your brokers, vendors and contacts approves their email domains. It also runs
              every night, so new partners are picked up on their own.
            </p>
          ) : null}
        </div>
      }
      bodyClassName="p-0"
    >
      {list.isError ? (
        <CompactErrorFallback
          message="Couldn't load the organization lists."
          onRetry={() => void list.refetch()}
        />
      ) : (
        <div className="flex max-h-[560px] min-h-0 flex-col">
          <DataGridTable
            tableId="mail-security-org-lists"
            columns={columns}
            data={list.rows}
            getRowId={(row) => row.uuid}
            isLoading={list.isLoading}
            fetchNextPage={() => void list.fetchNextPage()}
            hasNextPage={Boolean(list.hasNextPage)}
            isFetchingNextPage={list.isFetchingNextPage}
            emptyState={search || rules.length ? "No entries match." : "No entries yet."}
            renderToolbarLeft={() => (
              <QueryFilterButton
                config={queryConfig}
                isLoading={isConfigLoading}
                activeCount={activeFieldCount(rules)}
                open={filtersOpen}
                onOpenChange={setFiltersOpen}
                className={toolbarIconButtonClass}
              />
            )}
            renderToolbarRight={() => (
              <SearchField
                value={searchInput}
                onChange={setSearchInput}
                aria-label="Search entries"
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
            compactLayout
            autoHeight
          />
        </div>
      )}
      {addOpen ? (
        <ListEntryDialog
          create={create}
          open
          onOpenChange={setAddOpen}
          description="Leave the expiry date empty to keep the entry until you remove it."
        />
      ) : null}
      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open && !remove.isPending) setPendingDelete(null);
        }}
        title="Remove entry?"
        description={
          pendingDelete
            ? `${pendingDelete.value} will no longer be ${
                pendingDelete.list === "block" ? "blocked" : "approved"
              } for the organization.`
            : undefined
        }
        confirmLabel="Remove"
        pendingLabel="Removing…"
        isPending={remove.isPending}
        onConfirm={onConfirmDelete}
      />
    </SettingsSection>
  );
}
