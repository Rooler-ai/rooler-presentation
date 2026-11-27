"use client";

import type { OrganizationAnnouncementRead } from "@/shared/api/generated/models";
import { formatShortDateTime } from "@/shared/lib/format";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { Skeleton } from "@/shared/ui/components/skeleton";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import {
  IconCheckCircle,
  IconDotsHorizontal,
  IconEdit02,
  IconEye,
  IconSend01,
  IconSlashCircle01,
  IconTrash01,
} from "@/shared/ui/icons";

import { useAnnouncementStatsQuery } from "../hooks/use-announcement-authoring";
import { audienceSummary } from "../model/audience";
import {
  canArchiveAnnouncement,
  canPublishAnnouncement,
  canWithdrawAnnouncement,
} from "../model/announcement-form";
import { placementLabel, templateKeyLabel } from "../model/labels";
import { AnnouncementStatusChip } from "./announcement-status-chip";

export type AnnouncementRowAction =
  "edit" | "publish" | "withdraw" | "archive" | "acknowledgements";

export interface AnnouncementColumnOptions {
  /** `announcement:manage` — Edit / Publish / Withdraw / Archive. */
  canManage: boolean;
  isMutating: boolean;
  onAction: (action: AnnouncementRowAction, announcement: OrganizationAnnouncementRead) => void;
}

/** "Shown 12 · Followed 3 · Acknowledged 9" — read per row, only once it has been live. */
function AnnouncementStatsCell({ announcement }: { announcement: OrganizationAnnouncementRead }) {
  const hasBeenLive = announcement.status !== "draft";
  const stats = useAnnouncementStatsQuery(announcement.uuid, { enabled: hasBeenLive });
  if (!hasBeenLive) return <span className="text-label-tertiary">—</span>;
  if (stats.isPending) return <Skeleton className="h-4 w-32 rounded" />;
  if (stats.isError || !stats.data) return <span className="text-label-tertiary">—</span>;
  const {
    shown_users: shown,
    followed_users: followed,
    acknowledged_users: acknowledged,
  } = stats.data;
  return (
    <span className="truncate text-label-secondary tabular-nums">
      Shown <span className="text-label">{shown}</span> · Followed{" "}
      <span className="text-label">{followed}</span>
      {announcement.requires_acknowledgement ? (
        <>
          {" "}
          · Acknowledged <span className="text-label">{acknowledged ?? 0}</span>
        </>
      ) : null}
      <span className="text-label-tertiary"> of {stats.data.audience_size}</span>
    </span>
  );
}

const windowLabel = (announcement: OrganizationAnnouncementRead) => {
  const starts = announcement.starts_at
    ? formatShortDateTime(announcement.starts_at)
    : "When published";
  const ends = announcement.ends_at ? formatShortDateTime(announcement.ends_at) : "No end";
  return { starts, ends };
};

/** The Announcements table: name, template, audience, status, window, reach, the row menu. */
export function getAnnouncementColumns({
  canManage,
  isMutating,
  onAction,
}: AnnouncementColumnOptions): ColumnDef<OrganizationAnnouncementRead>[] {
  return [
    {
      id: "name",
      accessorKey: "name",
      header: "Name",
      cell: ({ row }) => (
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-medium text-label">{row.original.name}</span>
          {row.original.template?.title ? (
            <span className="truncate text-xs leading-[18px] text-label-secondary">
              {row.original.template.title}
            </span>
          ) : null}
        </div>
      ),
      size: 260,
      minSize: 180,
      enableHiding: false,
      enableSorting: false,
    },
    {
      id: "template",
      header: "Template",
      cell: ({ row }) => (
        <span className="truncate text-label">
          {templateKeyLabel(row.original.template?.key)}
          <span className="text-label-secondary"> · {placementLabel(row.original.placement)}</span>
        </span>
      ),
      size: 190,
      minSize: 140,
      enableSorting: false,
    },
    {
      id: "audience",
      header: "Audience",
      cell: ({ row }) => (
        <span className="truncate text-label">{audienceSummary(row.original.audience)}</span>
      ),
      size: 160,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => <AnnouncementStatusChip status={row.original.status} />,
      size: 120,
      minSize: 100,
      enableSorting: false,
    },
    {
      id: "window",
      header: "Window",
      cell: ({ row }) => {
        const { starts, ends } = windowLabel(row.original);
        return (
          <div className="flex min-w-0 flex-col text-xs leading-[18px]">
            <span className="truncate text-label">{starts}</span>
            <span className="truncate text-label-secondary">to {ends}</span>
          </div>
        );
      },
      size: 170,
      minSize: 140,
      enableSorting: false,
    },
    {
      id: "reach",
      header: "Reach",
      cell: ({ row }) => <AnnouncementStatsCell announcement={row.original} />,
      size: 300,
      minSize: 200,
      enableSorting: false,
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => {
        const announcement = row.original;
        const status = announcement.status;
        const items = [
          canManage && { action: "edit" as const, label: "Edit", icon: IconEdit02 },
          canManage &&
            canPublishAnnouncement(status) && {
              action: "publish" as const,
              label: "Publish",
              icon: IconSend01,
            },
          canManage &&
            canWithdrawAnnouncement(status) && {
              action: "withdraw" as const,
              label: "Withdraw",
              icon: IconSlashCircle01,
            },
          announcement.requires_acknowledgement && {
            action: "acknowledgements" as const,
            label: "Acknowledgements",
            icon: IconCheckCircle,
          },
          !canManage && { action: "edit" as const, label: "View", icon: IconEye },
          canManage &&
            canArchiveAnnouncement(status) && {
              action: "archive" as const,
              label: "Archive",
              icon: IconTrash01,
              destructive: true,
            },
        ].filter(Boolean) as {
          action: AnnouncementRowAction;
          label: string;
          icon: typeof IconEdit02;
          destructive?: boolean;
        }[];
        return (
          <div className="flex justify-end" onClick={(event) => event.stopPropagation()}>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7 text-label-secondary"
                  disabled={isMutating}
                  aria-label={`Actions for ${announcement.name}`}
                >
                  <IconDotsHorizontal className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                {items.map(({ action, label, icon: Icon, destructive }) => (
                  <DropdownMenuItem
                    key={action}
                    className={destructive ? "text-destructive focus:text-destructive" : undefined}
                    onSelect={() => onAction(action, announcement)}
                  >
                    <Icon className="mr-2 size-4" /> {label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      },
      size: 56,
      minSize: 56,
      enableSorting: false,
      enableHiding: false,
    },
  ];
}
