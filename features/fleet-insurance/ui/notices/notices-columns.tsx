"use client";

import type { AppFleetInsuranceSchemasNoticesNoticeRead as NoticeRead } from "@/shared/api/generated/models";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { noticeActionLabel, noticeCaseText } from "../../lib/notices";
import { coverageKindLabel } from "../../model/types";
import { NoticeDueCell, NoticeStatusBadge, NoticeUnitLink } from "./notice-cells";

export function getNoticeColumns(): ColumnDef<NoticeRead>[] {
  return [
    {
      id: "unit",
      header: "Unit",
      cell: ({ row }) => <NoticeUnitLink unit={row.original.unit} />,
      size: 150,
      minSize: 120,
    },
    {
      id: "action",
      header: "Notice",
      cell: ({ row }) => (
        <span className="truncate text-label">{noticeActionLabel(row.original.action)}</span>
      ),
      size: 160,
      minSize: 130,
    },
    {
      id: "case",
      header: "Case",
      cell: ({ row }) => {
        const text = noticeCaseText(row.original.case, row.original.message);
        return text ? (
          <span className="truncate text-label-secondary" title={text}>
            {text}
          </span>
        ) : (
          <span className="text-label-tertiary">—</span>
        );
      },
      size: 300,
      minSize: 180,
    },
    {
      id: "coverage",
      header: "Coverage",
      cell: ({ row }) => {
        const { coverage } = row.original;
        return (
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-sm/5 text-label">
              {coverage.label || coverageKindLabel(coverage.kind)}
            </span>
            <span className="truncate text-xs/4 text-label-tertiary">{coverage.insurer}</span>
          </span>
        );
      },
      size: 180,
      minSize: 140,
    },
    {
      id: "due",
      header: "Due",
      cell: ({ row }) => (
        <NoticeDueCell dueOn={row.original.due_on} daysLeft={row.original.days_left} />
      ),
      size: 140,
      minSize: 120,
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => <NoticeStatusBadge status={row.original.status} />,
      size: 170,
      minSize: 130,
    },
    {
      id: "message",
      header: "Message",
      cell: ({ row }) => (
        <span className="truncate text-label-secondary" title={row.original.message ?? undefined}>
          {row.original.message || "—"}
        </span>
      ),
      size: 320,
      minSize: 180,
    },
  ];
}
