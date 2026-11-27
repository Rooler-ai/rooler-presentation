"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useMemo, type ReactNode } from "react";

import { useDocumentSlotsRealtime } from "@/entities/document-slots";
import { cn } from "@/shared/lib/cn";
import { isNotFoundError } from "@/shared/lib/errors";
import { hasAnyPermission, PERMISSIONS, useCan, usePermissions } from "@/shared/rbac";
import { DetailTabPlaceholder } from "@/shared/ui";
import { DetailSkeleton } from "@/shared/ui/detail-shell";
import { NotInSelectionFallback } from "@/shared/ui/error-boundary";
import { SectionRouteTabs } from "@/shared/ui/section-route-tabs";
import { useBreadcrumbLabel } from "@/shared/hooks/use-breadcrumb-label";

import { useDriverDetailQuery } from "../../hooks";
import { formatDriverUserName } from "../../lib/co-driver";
import { driverWarningsOf } from "../../lib/qualification";
import { DriverDetailPageHeader } from "./driver-detail-page-header";
import {
  DRIVER_DETAIL_TABS,
  DRIVER_DETAIL_TAB_COUNT_TONES,
  DRIVER_DETAIL_TAB_PARAM,
  isDriverDetailTabValue,
  type DriverDetailTabCounts,
  type DriverDetailTabValue,
} from "./driver-detail-page-tabs";
import { DriverEditMain } from "./edit/driver-edit-main";
import { DriverPersonalEditPanel } from "./edit/driver-personal-edit-panel";
import { useDriverEditMode } from "./edit/use-driver-edit-mode";
import { DriverHrContractCard } from "./hr/driver-hr-contract-card";
import { DriverHrTab } from "./hr/driver-hr-tab";
import { DriverEmploymentsTable } from "./hr/driver-hr-tables";
import { DriverMainTab } from "./main/driver-main-tab";
import { DriverDetailSidebar } from "./sidebar/driver-detail-sidebar";
import { DriverWarnings } from "./warnings/driver-warnings";

export type DriverDetailPageViewProps = {
  driverUuid: string;
  /** Where the back arrow goes — the drivers table. */
  backHref: string;
  /**
   * Content of the Accounting tab. Composed in the widget layer (it wires
   * several accounting features together), so the route passes it in.
   */
  accountingSlot?: ReactNode;
  /** Content of the Fleet tab. Composed in the widget layer, like `accountingSlot`. */
  fleetSlot?: ReactNode;
  /** Content of the Trips tab. Composed in the widget layer, like `accountingSlot`. */
  tripsSlot?: ReactNode;
  /** Content of the Fuel tab. Composed in the widget layer, like `accountingSlot`. */
  fuelSlot?: ReactNode;
  /** Content of the Toll tab. Composed in the widget layer, like `accountingSlot`. */
  tollSlot?: ReactNode;
  /** Content of the Documents tab. Composed in the widget layer, like `accountingSlot`. */
  documentsSlot?: ReactNode;
  /** The sidebar's Documents checklist (the shared document-slots rail card), composed in the route. */
  sidebarDocumentsSlot?: ReactNode;
  /** Content of the Signatures tab (e-sign packages). Composed in the app layer, like `accountingSlot`. */
  signaturesSlot?: ReactNode;
  /** Content of the Safety tab. Composed in the widget layer, like `accountingSlot`. */
  safetySlot?: ReactNode;
  /** Content of the Inspections tab (§33). Composed in the widget layer, like `accountingSlot`. */
  inspectionsSlot?: ReactNode;
  /** Content of the Events tab (driver safety events). Composed in the route, like `accountingSlot`. */
  eventsSlot?: ReactNode;
  /** Content of the Inventory tab (the assets out in the driver's name). Composed in the route, like `accountingSlot`. */
  inventorySlot?: ReactNode;
  /**
   * Count chips on the tab strip, by tab — the Inspections tab's open "Needs a
   * person" cards, the Events tab's open events (amber). `undefined` hides one.
   */
  tabCounts?: DriverDetailTabCounts;
  /** Extra items for the header's ⋮ menu (Offboard driver). Widget-composed too. */
  headerMenuSlot?: ReactNode;
  /** Beside the driver's name in the header — the company badge (see the route). */
  headerTitleAside?: ReactNode;
  /**
   * What the body shows when the driver answers 404 under the selection — the
   * widget-composed "moved" state that can offer "Show in <company>". The HR
   * tab keeps its Employments table through a 404: the stints are filtered by
   * access, not by the selection. Absent → the generic not-in-selection fallback.
   */
  notFoundSlot?: ReactNode;
};

/**
 * Slots that lay out their own scroll regions — a body column beside a rail,
 * each scrolling on its own, the way the Main tab's content and sidebar do.
 */
const SELF_SCROLLING_SLOT_TABS = new Set<DriverDetailTabValue>([
  "fleet",
  "trips",
  "fuel",
  "toll",
  "inspections",
  "events",
]);

/**
 * Driver detail page (Figma 1389:104144): 55px header, the warnings banner when
 * the driver's qualification has any (Figma 6982:124833), the section tab
 * strip, then a two-column body — the active tab's content and a persistent
 * right sidebar (personal details, AI insights, notes & activity) that stays
 * across every tab. "Main" is the analytics dashboard; "Documents" hosts the
 * driver's files; the remaining tabs are placeholders until their sections
 * are built.
 */
export function DriverDetailPageView({
  driverUuid,
  backHref,
  accountingSlot,
  fleetSlot,
  tripsSlot,
  fuelSlot,
  tollSlot,
  documentsSlot,
  sidebarDocumentsSlot,
  signaturesSlot,
  safetySlot,
  inspectionsSlot,
  eventsSlot,
  inventorySlot,
  tabCounts,
  headerMenuSlot,
  headerTitleAside,
  notFoundSlot,
}: DriverDetailPageViewProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const { data: driver, isLoading, isError, error } = useDriverDetailQuery(driverUuid);
  const isNotFound = isError && isNotFoundError(error);
  // The Documents tab and its rail card refetch on `document_slots.changed` for this driver.
  useDocumentSlotsRealtime({ type: "driver", uuid: driverUuid });

  const driverName = driver ? formatDriverUserName(driver.user) || "Driver" : "";
  useBreadcrumbLabel(driverUuid, driverName || null);

  const tabParam = searchParams.get(DRIVER_DETAIL_TAB_PARAM);
  // Tabs whose data the member may not read are dropped from the strip, and a
  // deep link into one of them lands on Main instead of a 403 waterfall.
  const granted = usePermissions();
  const visibleTabs = useMemo(
    () =>
      DRIVER_DETAIL_TABS.filter((tab) =>
        hasAnyPermission(
          granted,
          "requiredPermissions" in tab ? tab.requiredPermissions : undefined,
        ),
      ),
    [granted],
  );
  const activeTab: DriverDetailTabValue =
    isDriverDetailTabValue(tabParam) && visibleTabs.some((tab) => tab.value === tabParam)
      ? tabParam
      : "main";

  const edit = useDriverEditMode(driver);
  const canUpdate = useCan(PERMISSIONS.DRIVER_UPDATE);
  const { isEditing, cancelEditing } = edit;

  // The warnings banner (`qualification` comes only to `compliance:read` callers); read-only,
  // like the header's score pill, so it steps aside while editing. A failed refetch keeps the
  // old `driver` in the cache — the banner goes with the error (a 404 shows the "moved" state).
  const warnings = useMemo(() => driverWarningsOf(driver?.qualification), [driver?.qualification]);
  const showWarnings = warnings.length > 0 && !isEditing && !isError;

  // Edit mode lives on the Main tab only; navigating away drops the draft.
  useEffect(() => {
    if (isEditing && activeTab !== "main") cancelEditing();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  // Each tab deep-links via `?tab=`, preserving any other params on the URL
  // (notably the `?truck=` / `?load=` panel keys opened from the Main tab).
  const buildHref = useMemo(
    () => (tab: DriverDetailTabValue) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set(DRIVER_DETAIL_TAB_PARAM, tab);
      return `${pathname}?${params.toString()}`;
    },
    [pathname, searchParams],
  );
  // Where the warnings dialog sends a CDL / medical card row — only while the member sees the tab.
  const documentsHref = visibleTabs.some((tab) => tab.value === "documents")
    ? buildHref("documents")
    : null;

  const tabs = useMemo(
    () =>
      visibleTabs.map((tab) => ({
        href: buildHref(tab.value),
        label: tab.label,
        icon: tab.icon,
        count: tabCounts?.[tab.value],
        countTone: DRIVER_DETAIL_TAB_COUNT_TONES[tab.value],
      })),
    [buildHref, visibleTabs, tabCounts],
  );

  const activeTabMeta = DRIVER_DETAIL_TABS.find((tab) => tab.value === activeTab)!;

  /** Tabs whose body is composed in the widget layer and passed in. */
  const slotContent =
    activeTab === "accounting"
      ? accountingSlot
      : activeTab === "fleet"
        ? fleetSlot
        : activeTab === "trips"
          ? tripsSlot
          : activeTab === "fuel"
            ? fuelSlot
            : activeTab === "toll"
              ? tollSlot
              : activeTab === "documents"
                ? documentsSlot
                : activeTab === "signatures"
                  ? signaturesSlot
                  : activeTab === "safety"
                    ? safetySlot
                    : activeTab === "inspections"
                      ? inspectionsSlot
                      : activeTab === "events"
                        ? eventsSlot
                        : activeTab === "inventory"
                          ? inventorySlot
                          : undefined;

  const tabContent =
    activeTab === "main" && driver ? (
      <DriverMainTab driverUuid={driverUuid} driver={driver} />
    ) : activeTab === "hr" && driver ? (
      <DriverHrTab driver={driver} />
    ) : (
      <div className="flex min-h-full flex-1 flex-col bg-surface p-4">
        <DetailTabPlaceholder label={activeTabMeta.label} icon={activeTabMeta.icon} />
      </div>
    );

  return (
    // The tenant shell pads every page; this frame runs edge to edge so the
    // header and the tab strip span the full content width, as in Figma.
    <div className="-mx-4 -my-4 flex min-h-0 flex-1 flex-col md:-mx-6 lg:-mx-8 lg:-my-6">
      <DriverDetailPageHeader
        // A bar while the driver loads; "Driver" when it can't be loaded.
        name={driver ? driverName || "Driver" : isLoading ? null : "Driver"}
        backHref={backHref}
        phone={driver?.user?.phone}
        secondaryPhone={driver?.user?.secondary_phone}
        driverUuid={driverUuid}
        isEditing={edit.isEditing}
        onStartEdit={driver && activeTab === "main" && canUpdate ? edit.startEditing : undefined}
        editLoading={isLoading && activeTab === "main" && canUpdate}
        onCancelEdit={edit.cancelEditing}
        onSaveEdit={() => void edit.submitEdit()}
        isSaving={edit.isSaving}
        menuSlot={headerMenuSlot}
        titleAside={edit.isEditing ? undefined : headerTitleAside}
        bordered={!showWarnings}
      />

      <DriverWarnings warnings={warnings} visible={showWarnings} documentsHref={documentsHref} />

      <SectionRouteTabs
        aria-label="Driver sections"
        variant="card"
        tabs={tabs}
        activeHref={buildHref(activeTab)}
        className="shrink-0 bg-surface p-3"
      />

      {/* The 4px `bg-surface-secondary` band under the tab strip (Figma) comes
          from the body row's own `pt-1` on the same background. */}
      {isNotFound && activeTab === "hr" ? (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-surface-secondary pt-1">
          <DriverEmploymentsTable driverUuid={driverUuid} />
        </div>
      ) : isNotFound && notFoundSlot ? (
        notFoundSlot
      ) : isError ? (
        isNotFound ? (
          /* Under a company selection a 404 has two meanings (ADR 0007): the
             driver was moved to a company that is not selected, or the record is
             gone (a revoked login 404s the same way — the copy claims neither).
             The fallback offers the first remedy — widening the selection. */
          <NotInSelectionFallback
            title="Driver not found in the selected companies"
            description="This driver may be employed at a company that isn't selected, or the record was removed."
            backHref={backHref}
            className="flex-1"
          />
        ) : (
          <div className="flex h-64 items-center justify-center text-muted-foreground">
            Could not load this driver.
          </div>
        )
      ) : slotContent ? (
        /* Accounting, Fleet and Fuel are widget-composed slots — full width, no
           sidebar, exactly the layout they were built for. They key off the
           route's `driverUuid` rather than the fetched record, so they render
           (and load their own sections) without waiting on it; a page-wide
           skeleton here would stand in for a layout they don't have. */
        <div
          className={cn(
            "flex min-h-0 flex-1 flex-col bg-surface-secondary pt-1",
            // A slot that splits itself into scroll columns needs the frame to
            // hold still — scrolling here would move both columns as one and
            // its own overflow would never come into play.
            SELF_SCROLLING_SLOT_TABS.has(activeTab) ? "overflow-hidden" : "overflow-y-auto",
          )}
        >
          {slotContent}
        </div>
      ) : isLoading || !driver ? (
        /* The view's own frame while the driver loads: the Main tab's sections
           and the sidebar's need only the uuid and load beside it; just the
           cards built from the driver record stand in as skeletons. */
        <div className="flex min-h-0 flex-1 gap-1 bg-surface-secondary pt-1">
          <div className="min-w-0 flex-1 overflow-y-auto">
            <div className="flex min-h-full flex-col">
              {activeTab === "main" ? (
                <DriverMainTab driverUuid={driverUuid} driver={null} />
              ) : (
                <div className="flex-1 bg-surface p-4">
                  <DetailSkeleton rows={8} />
                </div>
              )}
            </div>
          </div>
          <aside className="hidden w-[380px] shrink-0 overflow-y-auto lg:block xl:w-[412px]">
            {/* The HR tab's rail is the Contract card, built from the driver —
                its stand-in, not the main rail (whose sections would load for
                nothing). */}
            {activeTab === "hr" ? (
              <div className="bg-surface p-4">
                <DetailSkeleton rows={6} />
              </div>
            ) : (
              <DriverDetailSidebar
                driverUuid={driverUuid}
                driver={null}
                documentsSlot={sidebarDocumentsSlot}
              />
            )}
          </aside>
        </div>
      ) : edit.isEditing && activeTab === "main" ? (
        /* Edit mode (Figma 1660:118675): the Main tab's cards as forms, the
           sidebar reduced to the Personal Details form. Same column frame as
           view mode so nothing shifts on toggle. */
        <div className="flex min-h-0 flex-1 gap-1 bg-surface-secondary pt-1">
          <div className="min-w-0 flex-1 overflow-y-auto">
            <div className="flex min-h-full flex-col">
              <DriverEditMain edit={edit} />
            </div>
          </div>
          <aside className="hidden w-[380px] shrink-0 overflow-y-auto lg:block xl:w-[412px]">
            <DriverPersonalEditPanel driver={driver} form={edit.forms.personal} />
          </aside>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 gap-1 bg-surface-secondary pt-1">
          <div className="min-w-0 flex-1 overflow-y-auto">
            <div className="flex min-h-full flex-col">{tabContent}</div>
          </div>
          <aside className="hidden w-[380px] shrink-0 overflow-y-auto lg:block xl:w-[412px]">
            {/* The HR tab swaps the personal sidebar for the Contract card
                (Figma 1729:124292) — same column, different content. */}
            {activeTab === "hr" ? (
              <DriverHrContractCard driver={driver} />
            ) : (
              <DriverDetailSidebar
                driverUuid={driverUuid}
                driver={driver}
                documentsSlot={sidebarDocumentsSlot}
              />
            )}
          </aside>
        </div>
      )}

      {edit.reassignDialog}
    </div>
  );
}
