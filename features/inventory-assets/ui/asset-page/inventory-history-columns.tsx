"use client";

import type { AssetAssignmentRead, AssetVehicleKind } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import { OutlineStatusBadge, TruncatedText } from "@/shared/ui";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { UNASSIGNED_POOL_LABEL } from "@/shared/ui/entity-select";

import { conditionLine } from "../../model/condition";
import {
  signaturePresentation,
  stintSubline,
  stintUnitNumber,
  stintWhat,
} from "../../model/history";
import { InventoryAssetThumb } from "../type-page/inventory-asset-thumb";

const Empty = () => <span className="text-label-tertiary">—</span>;

const SignaturePill = ({ signature }: { signature: AssetAssignmentRead["receipt_signature"] }) => {
  const state = signaturePresentation(signature);
  return state ? (
    <OutlineStatusBadge wide label={<span style={{ color: state.color }}>{state.label}</span>} />
  ) : (
    <Empty />
  );
};

/**
 * The asset page's History (Figma 6692:153845): the stint's period with the
 * asset's picture (or its type's glyph); what happened, with who did it and the note under it; "Leased to" —
 * the unit's company when the stint began, the unassigned pool for a unit that
 * had none; the driver and the unit; the condition out and back ("New →
 * Good"); the receipt and the return form.
 */
export function getInventoryHistoryColumns({
  assetUuid,
  appliesTo,
}: {
  assetUuid: string;
  appliesTo: AssetVehicleKind | null | undefined;
}): ColumnDef<AssetAssignmentRead>[] {
  return [
    {
      id: "period",
      accessorKey: "started_on",
      header: "Period",
      cell: ({ row }) => (
        <span className="flex min-w-0 items-center gap-2">
          {/* Every row is this asset: its picture (the rail's query, no extra request). */}
          <InventoryAssetThumb assetUuid={assetUuid} appliesTo={appliesTo} />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-sm/5 font-medium text-label">
              {formatDate(row.original.started_on)}
            </span>
            <span className="text-xs/4 font-medium text-label-tertiary">
              {row.original.ended_on ? `to ${formatDate(row.original.ended_on)}` : "to now"}
            </span>
          </span>
        </span>
      ),
      size: 180,
      minSize: 160,
    },
    {
      id: "what",
      header: "What",
      cell: ({ row }) => {
        const subline = stintSubline(row.original);
        return (
          <span className="flex min-w-0 flex-col gap-0.5">
            <TruncatedText className="text-sm/5 font-medium text-label">
              {stintWhat(row.original)}
            </TruncatedText>
            {subline ? (
              <TruncatedText className="text-xs/4 font-medium text-label-tertiary">
                {subline}
              </TruncatedText>
            ) : null}
          </span>
        );
      },
      size: 260,
      minSize: 180,
      enableSorting: false,
      meta: { grow: true },
    },
    {
      id: "leased_to",
      accessorFn: (row) => row.company?.name ?? "",
      header: "Leased to",
      cell: ({ row }) => {
        const { company } = row.original;
        // Absent = a backend that doesn't say; null = the unit sat in the unassigned pool.
        if (company === undefined) return <Empty />;
        return company?.name ? (
          <TruncatedText className="text-sm/5 font-medium text-label">{company.name}</TruncatedText>
        ) : (
          <span className="text-sm/5 font-medium text-label-tertiary">{UNASSIGNED_POOL_LABEL}</span>
        );
      },
      size: 170,
      minSize: 140,
      enableSorting: false,
    },
    {
      id: "driver",
      accessorFn: (row) => row.responsible_driver?.name ?? "",
      header: "Driver",
      cell: ({ row }) => {
        const driver = row.original.responsible_driver?.name;
        const unit = stintUnitNumber(row.original);
        return (
          <span className="flex min-w-0 flex-col gap-0.5">
            {driver ? (
              <TruncatedText className="text-sm/5 font-medium text-label">{driver}</TruncatedText>
            ) : (
              <Empty />
            )}
            {unit ? (
              <TruncatedText className="text-xs/4 font-medium text-label-tertiary">
                {unit}
              </TruncatedText>
            ) : null}
          </span>
        );
      },
      size: 160,
      minSize: 130,
      enableSorting: false,
    },
    {
      id: "condition",
      header: "Condition",
      cell: ({ row }) => {
        const line = conditionLine(row.original.condition_out, row.original.condition_in);
        return line ? (
          <TruncatedText className="text-sm/5 font-medium text-label">{line}</TruncatedText>
        ) : (
          <Empty />
        );
      },
      size: 150,
      minSize: 130,
      enableSorting: false,
    },
    {
      id: "receipt",
      header: "Receipt",
      cell: ({ row }) => <SignaturePill signature={row.original.receipt_signature} />,
      size: 130,
      minSize: 110,
      enableSorting: false,
    },
    {
      id: "return_form",
      header: "Return form",
      cell: ({ row }) => <SignaturePill signature={row.original.return_signature} />,
      size: 140,
      minSize: 130,
      enableSorting: false,
    },
  ];
}
