"use client";

import { useMemo, useState } from "react";

import type {
  AnnouncementsManageListStatus,
  OrganizationAnnouncementRead,
} from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  ConfirmDialog,
  DataGridTable,
  ScopedLink,
  SegmentedControl,
  showSuccessToast,
  useScopedRouter,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { CompactErrorFallback, ReportingBoundary } from "@/shared/ui/error-boundary";
import { IconPlus } from "@/shared/ui/icons";
import { SettingsPageHeader } from "@/shared/ui/settings-page";

import {
  useAnnouncementLimitsQuery,
  useArchiveAnnouncementMutation,
  useManagedAnnouncementsQuery,
  usePublishAnnouncementMutation,
  usePublishedAnnouncementCountQuery,
  useWithdrawAnnouncementMutation,
} from "../hooks/use-announcement-authoring";
import { announcementEditPath, NEW_ANNOUNCEMENT_PATH } from "../model/routes";
import { AcknowledgementsDrawer } from "./acknowledgements-drawer";
import { getAnnouncementColumns, type AnnouncementRowAction } from "./announcements-columns";

type StatusFilter = NonNullable<AnnouncementsManageListStatus> | "all";

const STATUS_OPTIONS: ReadonlyArray<{ value: StatusFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "draft", label: "Drafts" },
  { value: "published", label: "Published" },
  { value: "withdrawn", label: "Withdrawn" },
];

type Confirm = {
  kind: "publish" | "withdraw" | "archive";
  announcement: OrganizationAnnouncementRead;
};

const CONFIRM_COPY: Record<
  Confirm["kind"],
  { title: string; description: string; label: string; pending: string; destructive: boolean }
> = {
  publish: {
    title: "Publish",
    description:
      "It starts showing to its audience inside the app from its start time (now, if it has none).",
    label: "Publish",
    pending: "Publishing…",
    destructive: false,
  },
  withdraw: {
    title: "Withdraw",
    description: "It stops showing at once. You can publish it again later.",
    label: "Withdraw",
    pending: "Withdrawing…",
    destructive: true,
  },
  archive: {
    title: "Archive",
    description: "It leaves this list for good, with its stats. This can't be undone.",
    label: "Archive",
    pending: "Archiving…",
    destructive: true,
  },
};

const SUCCESS_COPY: Record<Confirm["kind"], string> = {
  publish: "Announcement published.",
  withdraw: "Announcement withdrawn.",
  archive: "Announcement archived.",
};

/**
 * Administration › General › Announcements (`announcement:read`; writing with
 * `announcement:manage`): the organization's own in-app announcements — every
 * status, how many are published against the limit, and per row Edit / Publish /
 * Withdraw / Archive / Acknowledgements. Organization-level: works under any
 * company selection. Web announcements only for now (no driver-app target).
 */
export function AnnouncementsPage() {
  const canManage = useCan(PERMISSIONS.ANNOUNCEMENT_MANAGE);
  const router = useScopedRouter();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const list = useManagedAnnouncementsQuery(statusFilter === "all" ? null : statusFilter);
  const limits = useAnnouncementLimitsQuery();
  const publishedCount = usePublishedAnnouncementCountQuery();

  const publish = usePublishAnnouncementMutation();
  const withdraw = useWithdrawAnnouncementMutation();
  const archive = useArchiveAnnouncementMutation();
  const isMutating = publish.isPending || withdraw.isPending || archive.isPending;

  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [acknowledgementsOf, setAcknowledgementsOf] = useState<OrganizationAnnouncementRead | null>(
    null,
  );

  const columns = useMemo(
    () =>
      getAnnouncementColumns({
        canManage,
        isMutating,
        onAction: (action: AnnouncementRowAction, announcement) => {
          if (action === "edit") router.push(announcementEditPath(announcement.uuid));
          else if (action === "acknowledgements") setAcknowledgementsOf(announcement);
          else setConfirm({ kind: action, announcement });
        },
      }),
    [canManage, isMutating, router],
  );

  const runConfirm = () => {
    if (!confirm) return;
    const mutation = { publish, withdraw, archive }[confirm.kind];
    mutation.mutate(confirm.announcement.uuid, {
      onSuccess: () => showSuccessToast(SUCCESS_COPY[confirm.kind]),
      onSettled: () => setConfirm(null),
    });
  };

  const max = limits.data?.max_published;
  const limitLine =
    max != null && publishedCount.data != null
      ? `${publishedCount.data} of ${max} published`
      : null;
  const modalEvery = limits.data?.org_modal_every_hours;

  const copy = confirm ? CONFIRM_COPY[confirm.kind] : null;

  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4">
      <SettingsPageHeader
        title="Announcements"
        description="Messages your people see inside the app — a banner, a corner card or a modal, for everyone or the companies, departments, roles or people you pick."
        actions={
          canManage ? (
            <Button asChild className="h-9 gap-1.5 rounded-xl px-4 [&_svg]:size-4">
              <ScopedLink href={NEW_ANNOUNCEMENT_PATH}>
                <IconPlus aria-hidden />
                New announcement
              </ScopedLink>
            </Button>
          ) : undefined
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegmentedControl
          value={statusFilter}
          onValueChange={setStatusFilter}
          options={STATUS_OPTIONS}
          ariaLabel="Filter by status"
        />
        {limitLine ? (
          <p className="text-sm leading-5 text-label-secondary">
            <span className="font-medium text-label tabular-nums">{limitLine}</span>
            {modalEvery ? ` · a person sees at most one modal every ${modalEvery} hours` : null}
          </p>
        ) : null}
      </div>
      <ReportingBoundary name="announcement-authoring-list">
        {list.isError ? (
          <CompactErrorFallback
            message="Couldn't load the announcements."
            onRetry={() => void list.refetch()}
          />
        ) : (
          <DataGridTable
            tableId="announcement-authoring"
            toolbarVariant="bar"
            flushToolbar
            autoHeight
            columns={columns}
            data={list.data?.items ?? []}
            getRowId={(row) => row.uuid}
            isLoading={list.isPending}
            onRowClick={(row) => router.push(announcementEditPath(row.uuid))}
            emptyState={
              <p className="py-6 text-center text-sm leading-5 text-label-secondary">
                {statusFilter === "all"
                  ? canManage
                    ? "No announcements yet. Write one with New announcement."
                    : "No announcements yet."
                  : "No announcements with this status."}
              </p>
            }
          />
        )}
      </ReportingBoundary>

      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(open) => !open && !isMutating && setConfirm(null)}
        variant={copy?.destructive ? undefined : "default"}
        title={
          <>
            {copy?.title} “{confirm?.announcement.name}”?
          </>
        }
        description={copy?.description}
        confirmLabel={copy?.label ?? ""}
        pendingLabel={copy?.pending}
        isPending={isMutating}
        onConfirm={runConfirm}
      />
      <AcknowledgementsDrawer
        announcement={acknowledgementsOf}
        onClose={() => setAcknowledgementsOf(null)}
      />
    </div>
  );
}
