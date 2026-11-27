"use client";

import type { DriverRead } from "@/shared/api/generated/models";
import { InfoGrid } from "@/shared/ui";

import { useDriverActiveContractQuery } from "../../../hooks/use-driver-related-records";
import { contractCardItems } from "../../../lib/contract-card-items";

/**
 * HR tab's right column (Figma 1729:124292) — the governing contract, replacing
 * the personal-details sidebar on this tab. Same rows as the Main tab's
 * Contract card via `contractCardItems`; the dispatch-visibility flags in it
 * are still mocked (no API).
 */
export function DriverHrContractCard({ driver }: { driver: DriverRead }) {
  const { data: contract } = useDriverActiveContractQuery(driver.uuid);

  return (
    <section className="flex min-h-full flex-col gap-3 bg-surface px-4 py-3">
      <h3 className="text-lg/6 font-semibold text-label">Contract</h3>
      <InfoGrid items={contractCardItems(driver, contract)} />
    </section>
  );
}
