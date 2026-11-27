"use client";

import { sanitizeFromParam } from "@/shared/lib";
import { useParams, useSearchParams } from "next/navigation";
import { useMemo } from "react";

import { TruckDetailPageView, useTruckDetailQuery } from "@/features/trucks";
import {
  AssetMovedState,
  AssignmentMenuItems,
  useAssetAssignmentDialogs,
  type AssetRef,
} from "@/widgets/asset-assignment";
import { useScopedHref } from "@/shared/tenancy";
import { DocumentsTab, RailDocumentsCard } from "@/widgets/document-slots-tab";
import { EntityDetailPanels } from "@/widgets/entity-detail-panels";
import { TruckMaintenanceTab } from "@/widgets/vehicle-maintenance";
import { TruckClaimsTab } from "@/widgets/vehicle-claims";
import { TruckFinancesTab } from "@/widgets/vehicle-finances";
import { TruckFuelTollTab } from "@/widgets/truck-fuel-toll";
import { TruckHistoryTab } from "@/widgets/vehicle-history";
import { TruckInspectionsTab } from "@/widgets/vehicle-inspections";
import { TruckInventoryTab } from "@/widgets/truck-inventory";
import { TruckPtiTab } from "@/widgets/vehicle-pti";

/**
 * Truck detail page (Figma 1686:122527). Tab bodies are widget-composed slots
 * wired here (same contract as the driver detail page) — every tab has one now
 * except Main, whose body the view renders itself. Documents is the truck's
 * shared tab (`DocumentsTab`, `GET /trucks/{uuid}/document-slots`): the
 * slots, Other files and Linked from one endpoint — the File Manager keeps
 * the folder tree.
 * `EntityDetailPanels` stays mounted so entity references inside the tabs open
 * as drawers over the page. The company actions (Assign / Transfer / Unassign)
 * ride in the header's ⋮ menu with their dialogs mounted here, and a 404 under
 * the selection shows the "moved" state ("Show in <company>").
 */
export default function TruckDetailPage() {
  const { truckUuid } = useParams<{ truckUuid: string }>();
  const searchParams = useSearchParams();
  const scopedHref = useScopedHref();

  // Opened from the trucks table (or elsewhere) → the back arrow returns to
  // that exact URL, filters included; same `?from=` contract as the driver and
  // load detail routes. Only same-origin paths are honoured — a protocol-less
  // `//host` would otherwise navigate off-site.
  const from = sanitizeFromParam(searchParams.get("from"));
  const backHref = from ?? scopedHref("/fleet/trucks");

  // Same key as the view's own fetch — read from cache.
  const { data: truck } = useTruckDetailQuery(truckUuid);
  const asset = useMemo<AssetRef | undefined>(
    () =>
      truck
        ? { uuid: truck.uuid, label: truck.truck_number, company: truck.company ?? null }
        : undefined,
    [truck],
  );
  const assignment = useAssetAssignmentDialogs("truck");

  return (
    <>
      <EntityDetailPanels />
      <TruckDetailPageView
        truckUuid={truckUuid}
        backHref={backHref}
        financesSlot={<TruckFinancesTab truckUuid={truckUuid} />}
        maintenanceSlot={<TruckMaintenanceTab truckUuid={truckUuid} />}
        documentsSlot={<DocumentsTab owner={{ type: "truck", uuid: truckUuid }} />}
        sidebarDocumentsSlot={
          <RailDocumentsCard owner={{ type: "truck", uuid: truckUuid }} className="flex-1" />
        }
        inspectionsSlot={<TruckInspectionsTab truckUuid={truckUuid} />}
        ptiSlot={<TruckPtiTab truckUuid={truckUuid} />}
        fuelTollSlot={<TruckFuelTollTab truckUuid={truckUuid} />}
        inventorySlot={<TruckInventoryTab truckUuid={truckUuid} />}
        claimsSlot={<TruckClaimsTab truckUuid={truckUuid} />}
        historySlot={<TruckHistoryTab truckUuid={truckUuid} />}
        headerMenuSlot={
          <AssignmentMenuItems kind="truck" asset={asset} onAction={assignment.open} />
        }
        notFoundSlot={<AssetMovedState kind="truck" assetUuid={truckUuid} backHref={backHref} />}
      />
      {assignment.dialogs}
    </>
  );
}
