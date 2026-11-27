"use client";

import { SettingsPageHeader } from "@/shared/ui/settings-page";

import { FinancialTypesTable } from "./financial-types-table";

/**
 * Administration › Financial types: the vocabulary charge and pay lines are
 * categorised by. System types ship with the product and stay read-only.
 */
export function FinancialTypesPage() {
  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4">
      <SettingsPageHeader
        title="Financial types"
        description="The categories charge and pay lines are filed under. System types ship with the product and can't be changed."
      />
      <FinancialTypesTable />
    </div>
  );
}
