"use client";

import { useMemo, useState } from "react";
import { isPoolAsset, sanitizeFromParam } from "@/shared/lib";
import { Can, PERMISSIONS } from "@/shared/rbac";
import { useScopedHref } from "@/shared/tenancy";
import { useParams, useSearchParams } from "next/navigation";

import {
  DriverDetailPageView,
  ResetDriverPasswordDialog,
  ResetDriverPasswordMenuItem,
  formatDriverUserName,
  useDriverDetailQuery,
} from "@/features/drivers";
import {
  AssetMovedState,
  AssignmentMenuItems,
  PoolAssignButton,
  useAssetAssignmentDialogs,
  type AssetRef,
} from "@/widgets/asset-assignment";
import { CompanyBadge } from "@/shared/ui";
import { DriverEventsTab, useDriverEventsOpenBadge } from "@/features/safety-events";
import { DriverSignaturesTab } from "@/features/esign-driver";
import { EXPORT_TABLE_KEYS, useTableExport } from "@/features/data-export";
import { DriverInventoryTab } from "@/features/inventory-assets";
import { DriverAccountingTab } from "@/widgets/driver-accounting";
import { DocumentsTab, RailDocumentsCard } from "@/widgets/document-slots-tab";
import { DriverFleetTab } from "@/widgets/driver-fleet";
import { DriverFuelTab } from "@/widgets/driver-fuel";
import { DriverTollTab } from "@/widgets/driver-toll";
import { DriverTripsTab } from "@/widgets/driver-trips";
import { DriverSafetyTab } from "@/widgets/driver-safety";
import { DriverInspectionsTab, useDriverInspectionsBadgeCount } from "@/widgets/driver-inspections";
import { OffboardDriverDialogHost, OffboardDriverMenuItem } from "@/widgets/driver-offboarding";
import { HireDriverDialog, HireDriverMenuItem, RehireDriverMenuItem } from "@/widgets/driver-hire";
import { TerminateDriverDialog, TerminateDriverMenuItem } from "@/widgets/driver-termination";
import { EntityDetailPanels } from "@/widgets/entity-detail-panels";

/**
 * Driver detail page (Figma 1389:104443) — the driver profile that used to open
 * as a side drawer from the drivers table. `EntityDetailPanels` stays mounted so
 * the truck / trailer / load references inside the Main tab still open as
 * drawers over the page. Documents is the shared slot tab (`DocumentsTab`,
 * `GET /drivers/{uuid}/document-slots`: the qualification file's slots from
 * the hiring case and the driver's own folders), with its checklist in the
 * sidebar. "Request from driver" on the CDL and medical card slots is built
 * (`driverSlotExtras` from `features/drivers`, passed as `renderSlotExtras` to
 * both) but NOT mounted: how the bot reaches the driver is being settled with
 * the backend (handoffs/BAC-530) — mount it when that is answered. The driver's company sits beside the name (a pool driver reads
 * "Unassigned" with an inline Assign); the company actions (Assign / Transfer /
 * Unassign) ride in the ⋮ menu with their dialogs mounted here, and a 404 under the selection shows
 * the "moved" state ("Show in <company>").
 */
export default function DriverDetailPage() {
  const { driverUuid } = useParams<{ driverUuid: string }>();
  const searchParams = useSearchParams();
  const scopedHref = useScopedHref();
  // Kept here, not in the ⋮ menu: the dropdown unmounts its content on close,
  // which would take the confirmation with it.
  const [resetPasswordOpen, setResetPasswordOpen] = useState(false);
  const [terminateOpen, setTerminateOpen] = useState(false);
  const [hireOpen, setHireOpen] = useState(false);
  const [rehireOpen, setRehireOpen] = useState(false);
  const openEvents = useDriverEventsOpenBadge(driverUuid);

  // Opened from another page (AP tables, live-board…) → the back arrow
  // returns there; same `?from=` contract as the load details route.
  const from = sanitizeFromParam(searchParams.get("from"));

  // Same key as the view's own fetch — read from cache. A POOL driver (ADR
  // 0007) has no employer: the contract routes 400 on them, so Hire / Terminate
  // / Offboard are not offered — Assign is (and Rehire for an ex-employee).
  const { data: driver } = useDriverDetailQuery(driverUuid);
  const isPool = isPoolAsset(driver);
  const backHref = from ?? scopedHref("/hr/drivers");
  const asset = useMemo<AssetRef | undefined>(
    () =>
      driver
        ? {
            uuid: driver.uuid,
            label: formatDriverUserName(driver.user) || "Driver",
            company: driver.company ?? null,
          }
        : undefined,
    [driver],
  );
  const assignment = useAssetAssignmentDialogs("driver");
  // The Inventory tab's Download: the `inventory_assets` export under the tab's
  // driver filter (wired here: a feature may not import the export feature).
  const inventoryExport = useTableExport(EXPORT_TABLE_KEYS.inventory_assets);
  const exportInventory = (filters: string) => inventoryExport.onExportAll(undefined, { filters });
  // The Inspections tab's chip: open "Needs a person" cards that offer this
  // driver (a one-row count read); no chip without `inspection:read`.
  const inspectionsBadge = useDriverInspectionsBadgeCount(driverUuid);
  const tabCounts = useMemo(
    () => ({ inspections: inspectionsBadge, events: openEvents }),
    [inspectionsBadge, openEvents],
  );

  return (
    <>
      <EntityDetailPanels />
      <DriverDetailPageView
        driverUuid={driverUuid}
        backHref={backHref}
        accountingSlot={<DriverAccountingTab driverUuid={driverUuid} />}
        fleetSlot={<DriverFleetTab driverUuid={driverUuid} />}
        tripsSlot={<DriverTripsTab driverUuid={driverUuid} />}
        fuelSlot={<DriverFuelTab driverUuid={driverUuid} />}
        tollSlot={<DriverTollTab driverUuid={driverUuid} />}
        documentsSlot={<DocumentsTab owner={{ type: "driver", uuid: driverUuid }} />}
        sidebarDocumentsSlot={<RailDocumentsCard owner={{ type: "driver", uuid: driverUuid }} />}
        signaturesSlot={
          <DriverSignaturesTab
            driverUuid={driverUuid}
            companyUuid={driver?.company?.uuid ?? null}
          />
        }
        safetySlot={<DriverSafetyTab driverUuid={driverUuid} />}
        inspectionsSlot={<DriverInspectionsTab driverUuid={driverUuid} />}
        eventsSlot={<DriverEventsTab driverUuid={driverUuid} />}
        inventorySlot={
          <DriverInventoryTab
            driverUuid={driverUuid}
            onExport={inventoryExport.isExportDisabled ? undefined : exportInventory}
          />
        }
        tabCounts={tabCounts}
        headerTitleAside={
          driver && asset ? (
            isPool ? (
              <>
                <CompanyBadge company={null} />
                <PoolAssignButton kind="driver" onClick={() => assignment.open("assign", asset)} />
              </>
            ) : (
              <CompanyBadge company={driver.company ?? null} />
            )
          ) : null
        }
        headerMenuSlot={
          <>
            <Can permission={PERMISSIONS.DRIVER_UPDATE}>
              <ResetDriverPasswordMenuItem onSelect={() => setResetPasswordOpen(true)} />
            </Can>
            {isPool ? (
              <RehireDriverMenuItem driverUuid={driverUuid} onSelect={() => setRehireOpen(true)} />
            ) : (
              <>
                {/* Hire and Terminate are mutually exclusive: each renders only
                    on the contract state the other hides on. */}
                <HireDriverMenuItem driverUuid={driverUuid} onSelect={() => setHireOpen(true)} />
                <TerminateDriverMenuItem
                  driverUuid={driverUuid}
                  onSelect={() => setTerminateOpen(true)}
                />
                <OffboardDriverMenuItem driverUuid={driverUuid} />
              </>
            )}
            <AssignmentMenuItems kind="driver" asset={asset} onAction={assignment.open} />
          </>
        }
        notFoundSlot={<AssetMovedState kind="driver" assetUuid={driverUuid} backHref={backHref} />}
      />
      {assignment.dialogs}
      <ResetDriverPasswordDialog
        driverUuid={driverUuid}
        open={resetPasswordOpen}
        onOpenChange={setResetPasswordOpen}
      />
      <HireDriverDialog driverUuid={driverUuid} open={hireOpen} onOpenChange={setHireOpen} />
      <HireDriverDialog
        driverUuid={driverUuid}
        open={rehireOpen}
        onOpenChange={setRehireOpen}
        mode="rehire"
      />
      <TerminateDriverDialog
        driverUuid={driverUuid}
        open={terminateOpen}
        onOpenChange={setTerminateOpen}
      />
      <OffboardDriverDialogHost driverUuid={driverUuid} />
    </>
  );
}
