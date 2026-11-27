"use client";

import { ContractStatus } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import { InfoGrid, type InfoGridItem } from "@/shared/ui";

import { useVendorOwnerContractsQuery } from "../hooks/use-vendor-owner-contracts-query";
import { OWNER_CONTRACT_STATUS_LABELS, PAY_BASE_LABELS } from "../model/labels";

/**
 * "Contract" rail of the vendor HR tab (Figma 4081:91465) — the vendor's
 * active owner contract only; with none active every row reads as unset
 * rather than borrowing an ended one. The Figma card is the driver
 * contract's copy (Driver role, Show trip rates…); the rows below are the
 * fields an owner contract actually has.
 */
export function VendorOwnerContractCard({ vendorUuid }: { vendorUuid: string }) {
  const { data = [] } = useVendorOwnerContractsQuery(vendorUuid);
  const contract = data.find((row) => row.status === ContractStatus.active);

  const items: InfoGridItem[] = [
    { label: "Contract number", value: contract?.contract_number },
    { label: "Status", value: contract ? OWNER_CONTRACT_STATUS_LABELS[contract.status] : null },
    {
      label: "Owner share",
      value: contract
        ? `${Number(contract.share_percentage).toLocaleString("en-US", { maximumFractionDigits: 2 })}%`
        : null,
    },
    {
      label: "Driver pay base",
      value: contract ? PAY_BASE_LABELS[contract.driver_pay_base] : null,
    },
    {
      label: "Start date",
      value: contract?.contract_start_date ? formatDate(contract.contract_start_date) : null,
    },
    {
      label: "End date",
      value: contract?.contract_end_date ? formatDate(contract.contract_end_date) : null,
    },
    {
      label: "Vehicles",
      value: contract?.vehicles.length
        ? contract.vehicles.map((vehicle) => vehicle.number).join(", ")
        : null,
      span: "full",
    },
    { label: "Notes", value: contract?.notes, span: "full" },
  ];

  return (
    <section className="flex min-h-full flex-col gap-3 bg-surface px-4 py-3">
      <h3 className="text-lg/6 font-semibold text-label">Contract</h3>
      <InfoGrid items={items} />
    </section>
  );
}
