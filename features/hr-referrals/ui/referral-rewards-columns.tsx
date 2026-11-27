import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { CellActions, companyColumn } from "@/shared/ui";

import { formatBonusAmount, formatReferralDate } from "../lib/format";
import type { ReferralRewardListRead } from "../model/types";
import { ReferralStatusBadge } from "./referral-status-badge";

export interface ReferralRewardColumnActions {
  onOpen: (reward: ReferralRewardListRead) => void;
  /** The selection spans several companies (`useShowCompanyColumn()`) — adds the Company column. */
  showCompany?: boolean;
}

export function getReferralRewardColumns(
  actions: ReferralRewardColumnActions,
): ColumnDef<ReferralRewardListRead>[] {
  return [
    {
      id: "candidate",
      header: "Candidate",
      enableHiding: false,
      enableSorting: false,
      cell: ({ row }) => (
        <div className="group/cell relative flex w-full min-w-0 items-center pr-2">
          <span className="truncate text-sm font-medium">
            {row.original.candidate?.full_name?.trim() || "—"}
          </span>
          <CellActions onOpen={() => actions.onOpen(row.original)} openAriaLabel="Open payout" />
        </div>
      ),
      size: 200,
      minSize: 150,
    },
    ...(actions.showCompany ? [companyColumn<ReferralRewardListRead>((row) => row.company)] : []),
    {
      id: "status",
      header: "Status",
      accessorKey: "status",
      cell: ({ row }) => <ReferralStatusBadge status={row.original.status} />,
      size: 130,
      minSize: 110,
    },
    {
      id: "referrer",
      header: "Referrer",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-sm">{row.original.referrer?.full_name?.trim() || "—"}</span>
      ),
      size: 200,
      minSize: 150,
    },
    {
      id: "bonus_amount",
      header: "Bonus",
      accessorKey: "bonus_amount",
      cell: ({ row }) => (
        <span className="text-sm font-medium tabular-nums">
          {formatBonusAmount(row.original.bonus_amount)}
        </span>
      ),
      size: 130,
      minSize: 110,
    },
    {
      id: "eligibility_note",
      header: "Note",
      accessorKey: "eligibility_note",
      enableSorting: false,
      cell: ({ row }) => (
        <span className="block max-w-[360px] truncate text-sm text-muted-foreground">
          {row.original.eligibility_note?.trim() || "—"}
        </span>
      ),
      size: 320,
      minSize: 180,
    },
    {
      id: "paid_at",
      header: "Paid",
      accessorKey: "paid_at",
      cell: ({ row }) => (
        <span className="text-sm tabular-nums">{formatReferralDate(row.original.paid_at)}</span>
      ),
      size: 170,
      minSize: 140,
    },
    {
      id: "created_at",
      header: "Created",
      accessorKey: "created_at",
      cell: ({ row }) => (
        <span className="text-sm tabular-nums">{formatReferralDate(row.original.created_at)}</span>
      ),
      size: 170,
      minSize: 140,
    },
  ];
}
