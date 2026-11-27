"use client";

import type { PolicyRead } from "@/shared/api/generated/models";
import { companyColumn, OutlineStatusBadge } from "@/shared/ui";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { fmcsaCancellationText, policyStatusOf, policyTermText } from "../../lib/policies";
import { INSURANCE_TONE_PILL_CLASS } from "../../model/types";

const Empty = () => <span className="text-label-tertiary">—</span>;

export function PolicyStatusPill({ status }: { status: string }) {
  const { label, tone } = policyStatusOf(status);
  return <OutlineStatusBadge label={label} className={INSURANCE_TONE_PILL_CLASS[tone]} />;
}

export function PolicyInForcePill({ inForce }: { inForce: boolean }) {
  return (
    <OutlineStatusBadge
      label={inForce ? "In force" : "Not in force"}
      className={INSURANCE_TONE_PILL_CLASS[inForce ? "ok" : "muted"]}
    />
  );
}

export function getPoliciesColumns(showCompany: boolean): ColumnDef<PolicyRead>[] {
  return [
    {
      id: "insurer",
      accessorKey: "insurer_name",
      header: "Insurer",
      cell: ({ row }) => (
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-medium text-label">{row.original.insurer_name}</span>
          {row.original.insurer ? null : (
            <span className="truncate text-xs text-accent-orange">Pick the insurer</span>
          )}
        </div>
      ),
      size: 240,
      minSize: 160,
    },
    ...(showCompany ? [companyColumn<PolicyRead>((row) => row.company)] : []),
    {
      id: "policy_number",
      accessorKey: "policy_number",
      header: "Number",
      cell: ({ row }) => row.original.policy_number ?? <Empty />,
      size: 160,
      minSize: 110,
    },
    {
      id: "term",
      accessorKey: "expires_on",
      header: "Term",
      cell: ({ row }) => policyTermText(row.original) ?? <Empty />,
      size: 240,
      minSize: 180,
    },
    {
      id: "status",
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => {
        const fmcsa = fmcsaCancellationText(row.original);
        return (
          <div className="flex min-w-0 flex-col items-start gap-0.5">
            <PolicyStatusPill status={row.original.status} />
            {fmcsa ? (
              <span className="truncate text-xs text-accent-red" title={fmcsa}>
                {fmcsa}
              </span>
            ) : null}
          </div>
        );
      },
      size: 280,
      minSize: 180,
    },
    {
      id: "in_force",
      accessorKey: "in_force",
      header: "In force",
      cell: ({ row }) => <PolicyInForcePill inForce={row.original.in_force} />,
      size: 130,
      minSize: 110,
    },
    {
      id: "coverages",
      accessorFn: (row) => row.coverages?.map((coverage) => coverage.label).join(", ") ?? "",
      header: "Coverages",
      cell: ({ getValue }) => {
        const text = getValue() as string;
        return text ? (
          <span className="truncate" title={text}>
            {text}
          </span>
        ) : (
          <Empty />
        );
      },
      size: 280,
      minSize: 160,
      enableSorting: false,
    },
  ];
}
