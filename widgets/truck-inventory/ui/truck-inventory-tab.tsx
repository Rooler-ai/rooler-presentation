"use client";

import { useState } from "react";
import { Plus } from "lucide-react";

import { InventoryAssetFormDialog, InventoryAssetsTable } from "@/features/inventory-assets";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { DetailPageSection } from "@/shared/ui/detail";

export type TruckInventoryTabProps = {
  truckUuid: string;
};

/**
 * Inventory tab of the truck detail page — equipment installed on this truck.
 * The embedded table hides its own toolbar (bare title over a bare table, the
 * driver/toll-tab convention), so this widget owns the one action that still
 * makes sense scoped to a single truck: adding an asset pre-scoped to it.
 */
export function TruckInventoryTab({ truckUuid }: TruckInventoryTabProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const canCreate = useCan(PERMISSIONS.INVENTORY_ASSET_CREATE);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto bg-surface-secondary">
      {canCreate ? (
        <div className="flex shrink-0 items-center justify-end bg-surface px-4 pt-3">
          <Button
            className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
            onClick={() => setCreateOpen(true)}
          >
            <Plus className="mr-1.5 size-4" />
            Add asset
          </Button>
        </div>
      ) : null}

      <DetailPageSection title="Inventory">
        <InventoryAssetsTable
          truckUuid={truckUuid}
          hideToolbar
          autoHeight
          filtersParamKey="inventory_filters"
        />
      </DetailPageSection>

      <InventoryAssetFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        defaultTruckUuid={truckUuid}
      />
    </div>
  );
}
