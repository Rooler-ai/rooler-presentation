"use client";

import {
  MailSecurityLevelBadge,
  mailSecurityActionTakenLabel,
  mailSecurityCategoryLabel,
  mailSecurityVerdictModeLabel,
} from "@/entities/mail-security";
import type { MailSecurityVerdictRead } from "@/shared/api/generated/models";
import { formatDate, formatDateTime } from "@/shared/lib/format";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import type { SortFieldMap } from "@/shared/ui/data-grid-table/server-sorting";

/** Column id → backend sort field (`query-config.sortable`). */
export const VERDICT_SORT_FIELDS: SortFieldMap = {
  received: "received_at",
  level: "level",
  sender: "sender_domain",
};

const DASH = <span className="text-label-tertiary">—</span>;

/**
 * The verdict log's columns. `showOrgColumns` (the viewer has
 * `mail_security:read`, so the log spans every member's mailbox and shadow
 * verdicts) adds Mailbox and Mode.
 */
export function getVerdictColumns({
  showOrgColumns,
}: {
  showOrgColumns: boolean;
}): ColumnDef<MailSecurityVerdictRead>[] {
  const columns: (ColumnDef<MailSecurityVerdictRead> | null)[] = [
    {
      id: "received",
      header: "Received",
      cell: ({ row }) => (
        <span className="truncate text-label-secondary">
          {formatDateTime(row.original.received_at)}
        </span>
      ),
      size: 170,
      minSize: 140,
    },
    {
      id: "level",
      header: "Level",
      cell: ({ row }) => <MailSecurityLevelBadge level={row.original.level} />,
      size: 130,
      minSize: 110,
    },
    {
      id: "sender",
      header: "Sender",
      cell: ({ row }) => {
        const { sender_name, sender_email } = row.original;
        if (!sender_name && !sender_email) return DASH;
        return (
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-sm/5 text-label">{sender_name || sender_email}</span>
            {sender_name && sender_email ? (
              <span className="truncate text-xs/4 text-label-tertiary">{sender_email}</span>
            ) : null}
          </span>
        );
      },
      size: 220,
      minSize: 160,
    },
    {
      id: "subject",
      header: "Subject",
      cell: ({ row }) => (
        <span className="truncate text-label" title={row.original.subject ?? undefined}>
          {row.original.subject || "(No subject)"}
        </span>
      ),
      size: 300,
      minSize: 180,
    },
    showOrgColumns
      ? {
          id: "mailbox",
          header: "Mailbox",
          cell: ({ row }) => (
            <span className="truncate text-label-secondary">{row.original.mailbox_email}</span>
          ),
          size: 200,
          minSize: 150,
        }
      : null,
    {
      id: "categories",
      header: "Categories",
      cell: ({ row }) => {
        const categories = row.original.categories ?? [];
        if (!categories.length) return DASH;
        const text = categories.map(mailSecurityCategoryLabel).join(", ");
        return (
          <span className="truncate text-label-secondary" title={text}>
            {text}
          </span>
        );
      },
      size: 220,
      minSize: 140,
    },
    {
      id: "action",
      header: "Action",
      cell: ({ row }) => {
        const { action_taken, enforced } = row.original;
        return (
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-sm/5 text-label">
              {mailSecurityActionTakenLabel(action_taken)}
            </span>
            {action_taken !== "none" && !enforced ? (
              <span className="truncate text-xs/4 text-label-tertiary">Not applied</span>
            ) : null}
          </span>
        );
      },
      size: 150,
      minSize: 120,
    },
    showOrgColumns
      ? {
          id: "mode",
          header: "Mode",
          cell: ({ row }) =>
            row.original.mode === "shadow" ? (
              <span className="inline-flex h-6 items-center rounded-[14px] bg-surface-secondary px-2 text-xs leading-[18px] font-medium text-label-tertiary">
                {mailSecurityVerdictModeLabel(row.original.mode)}
              </span>
            ) : (
              <span className="text-label-secondary">
                {mailSecurityVerdictModeLabel(row.original.mode)}
              </span>
            ),
          size: 120,
          minSize: 100,
        }
      : null,
    {
      id: "follow-up",
      header: "Released / reported",
      cell: ({ row }) => {
        const { released_at, reported_at } = row.original;
        if (!released_at && !reported_at) return DASH;
        return (
          <span className="flex min-w-0 flex-col text-xs/4 text-label-secondary">
            {released_at ? (
              <span className="truncate">Marked safe {formatDate(released_at)}</span>
            ) : null}
            {reported_at ? (
              <span className="truncate">Reported {formatDate(reported_at)}</span>
            ) : null}
          </span>
        );
      },
      size: 170,
      minSize: 140,
    },
  ];
  return columns.filter((column): column is ColumnDef<MailSecurityVerdictRead> => column !== null);
}
