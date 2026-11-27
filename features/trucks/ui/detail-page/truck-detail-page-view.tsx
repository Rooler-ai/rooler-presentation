"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { useDocumentSlotsRealtime } from "@/entities/document-slots";
import { cn } from "@/shared/lib/cn";
import { isNotFoundError } from "@/shared/lib/errors";
import { hasAnyPermission, PERMISSIONS, useCan, usePermissions } from "@/shared/rbac";
import { DetailTabPlaceholder } from "@/shared/ui";
import { DetailSkeleton } from "@/shared/ui/detail-shell";
import { NotInSelectionFallback } from "@/shared/ui/error-boundary";
import { SectionRouteTabs } from "@/shared/ui/section-route-tabs";
import { useBreadcrumbLabel } from "@/shared/hooks/use-breadcrumb-label";
import { useScopeKey } from "@/shared/tenancy";

import { useTruckDetailQuery, useTruckOverviewQuery } from "../../hooks";
import { useTrucksRealtime } from "../../realtime/use-trucks-realtime";
import { TruckDetailsEditPanel } from "./edit/truck-details-edit-panel";
import { TruckEditMain } from "./edit/truck-edit-main";
import { useTruckEditMode } from "./edit/use-truck-edit-mode";
import { TruckActivityTab } from "./activity/truck-activity-tab";
import { TruckBinderTab } from "./binder/truck-binder-tab";
import { TruckMainTab } from "./main/truck-main-tab";
import { TruckIftaDecalsDialog } from "./overview/truck-ifta-decals-dialog";
import { TruckInspectionBanner } from "./overview/truck-inspection-banner";
import { TruckDetailPageHeader } from "./truck-detail-page-header";
import {
  TRUCK_DETAIL_TABS,
  TRUCK_DETAIL_TAB_PARAM,
  isTruckDetailTabValue,
  type TruckDetailTabValue,
} from "./truck-detail-page-tabs";
import { TruckDetailSidebar } from "./truck-detail-sidebar";

/**
 * Slots that lay out their own scroll regions — a body column beside a rail,
 * each scrolling on its own, the way the Main tab's content and sidebar do.
 */
const SELF_SCROLLING_SLOT_TABS = new Set<TruckDetailTabValue>([
  "finances",
  "maintenance",
  "fuel-toll",
  "binder",
  "activity",
]);

export type TruckDetailPageViewProps = {
  truckUuid: string;
  /** Where the back arrow goes — the trucks table. */
  backHref: string;
  /**
   * Per-tab body slots, composed in the widget layer and passed in by the
   * route (same contract as the driver detail page). A tab without a slot
   * renders the coming-soon placeholder — replace each as its section lands.
   */
  mainSlot?: ReactNode;
  financesSlot?: ReactNode;
  maintenanceSlot?: ReactNode;
  documentsSlot?: ReactNode;
  /** The Main-tab sidebar's Documents checklist (the document-slots widget's rail card). */
  sidebarDocumentsSlot?: ReactNode;
  ptiSlot?: ReactNode;
  inspectionsSlot?: ReactNode;
  fuelTollSlot?: ReactNode;
  inventorySlot?: ReactNode;
  claimsSlot?: ReactNode;
  historySlot?: ReactNode;
  /**
   * Company actions for the header's ⋮ menu (Assign / Transfer / Unassign),
   * composed in the widget layer like the tab slots.
   */
  headerMenuSlot?: ReactNode;
  /**
   * What the body shows when the truck answers 404 under the selection — the
   * widget-composed "moved" state that can offer "Show in <company>". The
   * History tab keeps rendering through a 404: its company periods are
   * filtered by access, not by the selection. Absent → the generic
   * not-in-selection fallback.
   */
  notFoundSlot?: ReactNode;
};

/**
 * The overview's tab badges (§35) by tab — a null count (0, no permission, or
 * permits before Section 37) shows no badge.
 */
const TAB_BADGE_KEY: Partial<
  Record<TruckDetailTabValue, "inspections" | "maintenance" | "documents">
> = {
  inspections: "inspections",
  maintenance: "maintenance",
  documents: "documents",
};

/**
 * Truck detail page (Figma 1686:122527): 54px header over the section tab
 * strip, then the active tab's content. The §35 overview read feeds the
 * header's pills and subline, the roadside-inspection banner under it (on
 * every tab), the tab badges and the Main tab's overview cards. The Main tab splits into two columns —
 * its content plus the right sidebar (truck details, AI insights, notes &
 * activity); every other tab renders full width.
 */
export function TruckDetailPageView({
  truckUuid,
  backHref,
  mainSlot,
  financesSlot,
  maintenanceSlot,
  documentsSlot,
  sidebarDocumentsSlot,
  ptiSlot,
  inspectionsSlot,
  fuelTollSlot,
  inventorySlot,
  claimsSlot,
  historySlot,
  headerMenuSlot,
  notFoundSlot,
}: TruckDetailPageViewProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const { data: truck, isLoading, isError, error } = useTruckDetailQuery(truckUuid);
  // A move to another company (here or in another tab) re-reads the truck: an
  // unassign or a transfer out of the selection lands on the "moved" state.
  useTrucksRealtime(useScopeKey());
  const isNotFound = isError && isNotFoundError(error);
  const { data: overview } = useTruckOverviewQuery(truckUuid);
  // `document_slots.changed` (fleet channel) refetches the Documents tab and the rail checklist.
  useDocumentSlotsRealtime({ type: "truck", uuid: truckUuid });
  const [iftaDecalsOpen, setIftaDecalsOpen] = useState(false);

  useBreadcrumbLabel(truckUuid, truck?.truck_number ?? null);

  const tabParam = searchParams.get(TRUCK_DETAIL_TAB_PARAM);
  // Tabs whose data the member may not read are dropped from the strip, and a
  // deep link into one of them lands on Main instead of a 403 waterfall.
  const granted = usePermissions();
  const visibleTabs = useMemo(
    () =>
      TRUCK_DETAIL_TABS.filter((tab) =>
        hasAnyPermission(
          granted,
          "requiredPermissions" in tab ? tab.requiredPermissions : undefined,
        ),
      ),
    [granted],
  );
  const activeTab: TruckDetailTabValue =
    isTruckDetailTabValue(tabParam) && visibleTabs.some((tab) => tab.value === tabParam)
      ? tabParam
      : "main";

  const canUpdate = useCan(PERMISSIONS.TRUCK_UPDATE);
  const edit = useTruckEditMode(truck);
  const { isEditing, cancelEditing } = edit;

  // Edit mode lives on the Main tab only; navigating away drops the draft.
  useEffect(() => {
    if (isEditing && activeTab !== "main") cancelEditing();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  // Each tab deep-links via `?tab=`, preserving any other params on the URL.
  const buildHref = useMemo(
    () => (tab: TruckDetailTabValue) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set(TRUCK_DETAIL_TAB_PARAM, tab);
      return `${pathname}?${params.toString()}`;
    },
    [pathname, searchParams],
  );

  const tabs = useMemo(
    () =>
      visibleTabs.map((tab) => {
        const badgeKey = TAB_BADGE_KEY[tab.value];
        const count = badgeKey ? overview?.tabs[badgeKey] : null;
        return {
          href: buildHref(tab.value),
          label: tab.label,
          icon: tab.icon,
          count: count ?? undefined,
        };
      }),
    [buildHref, visibleTabs, overview],
  );

  const activeTabMeta = TRUCK_DETAIL_TABS.find((tab) => tab.value === activeTab)!;

  const slots: Record<TruckDetailTabValue, ReactNode> = {
    main: mainSlot,
    finances: financesSlot,
    maintenance: maintenanceSlot,
    documents: documentsSlot,
    // Rendered by the view itself, like Main: the binder is this slice's own.
    binder: truck ? (
      <TruckBinderTab truckUuid={truckUuid} truckNumber={truck.truck_number ?? null} />
    ) : undefined,
    pti: ptiSlot,
    inspections: inspectionsSlot,
    "fuel-toll": fuelTollSlot,
    inventory: inventorySlot,
    claims: claimsSlot,
    // The view's own too: event log + notes of this truck.
    activity: <TruckActivityTab truckUuid={truckUuid} />,
    history: historySlot,
  };

  const tabContent =
    // Edit mode shows only the editable cards — the stats strip and the
    // Location & tracking card are read-only surfaces (driver-page pattern).
    edit.isEditing && activeTab === "main" ? (
      <TruckEditMain edit={edit} />
    ) : (
      (slots[activeTab] ??
      (activeTab === "main" && truck ? (
        <TruckMainTab
          truck={truck}
          overview={overview}
          documentsHref={
            visibleTabs.some((tab) => tab.value === "documents") ? buildHref("documents") : null
          }
          maintenanceHref={
            visibleTabs.some((tab) => tab.value === "maintenance") ? buildHref("maintenance") : null
          }
          onOpenIftaDecals={() => setIftaDecalsOpen(true)}
        />
      ) : undefined) ?? (
        <div className="flex min-h-full flex-1 flex-col bg-surface p-4">
          <DetailTabPlaceholder label={activeTabMeta.label} icon={activeTabMeta.icon} />
        </div>
      ))
    );

  return (
    // The tenant shell pads every page; this frame runs edge to edge so the
    // header and the tab strip span the full content width, as in Figma.
    <div className="-mx-4 -my-4 flex min-h-0 flex-1 flex-col md:-mx-6 lg:-mx-8 lg:-my-6">
      <TruckDetailPageHeader
        name={truck?.truck_number ?? "Truck"}
        backHref={backHref}
        truckUuid={truckUuid}
        overview={overview}
        isEditing={edit.isEditing}
        onStartEdit={truck && canUpdate && activeTab === "main" ? edit.startEditing : undefined}
        onCancelEdit={edit.cancelEditing}
        onSaveEdit={() => void edit.submitEdit()}
        isSaving={edit.isSaving}
        menuSlot={headerMenuSlot}
      />

      {overview?.banner ? <TruckInspectionBanner banner={overview.banner} /> : null}

      <SectionRouteTabs
        aria-label="Truck sections"
        variant="card"
        tabs={tabs}
        activeHref={buildHref(activeTab)}
        className="shrink-0 bg-surface p-3"
      />

      {/* The 4px `bg-surface-secondary` band under the tab strip (Figma) comes
          from the body row's own `pt-1` on the same background. */}
      {isNotFound && activeTab === "history" && historySlot ? (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-surface-secondary pt-1">
          {historySlot}
        </div>
      ) : isNotFound && notFoundSlot ? (
        notFoundSlot
      ) : isError ? (
        isNotFound ? (
          /* Under a company selection a 404 has two meanings (ADR 0007): the
             truck was moved to a company that is not selected, or it is gone.
             The fallback offers the first remedy — widening the selection — and
             the detail re-keys on the new scope on its own. */
          <NotInSelectionFallback
            title="Truck not found in the selected companies"
            description="This truck may have been moved to a company that isn't selected, or it was deleted."
            backHref={backHref}
            className="flex-1"
          />
        ) : (
          <div className="flex h-64 items-center justify-center text-muted-foreground">
            Could not load this truck.
          </div>
        )
      ) : isLoading || !truck ? (
        <div className="p-4">
          <DetailSkeleton rows={8} />
        </div>
      ) : activeTab === "main" ? (
        <div className="flex min-h-0 flex-1 gap-1 bg-surface-secondary pt-1">
          <div className="min-w-0 flex-1 overflow-y-auto">
            <div className="flex min-h-full flex-col">{tabContent}</div>
          </div>
          {/* Truck details / AI insights / notes belong to the Main tab only —
              every other section owns the full width and brings its own rail. */}
          <aside className="hidden w-[380px] shrink-0 overflow-y-auto lg:block xl:w-[412px]">
            {/* Edit mode reduces the sidebar to the Truck details form, the
                driver page's pattern. */}
            {edit.isEditing ? (
              <TruckDetailsEditPanel truck={truck} form={edit.forms.details} />
            ) : (
              <TruckDetailSidebar truck={truck} documentsSlot={sidebarDocumentsSlot} />
            )}
          </aside>
        </div>
      ) : (
        <div
          className={cn(
            "flex min-h-0 flex-1 flex-col bg-surface-secondary pt-1",
            // A tab that splits itself into scroll columns needs the frame to
            // hold still — scrolling here would move both columns as one and
            // its own overflow would never come into play.
            SELF_SCROLLING_SLOT_TABS.has(activeTab) ? "overflow-hidden" : "overflow-y-auto",
          )}
        >
          {tabContent}
        </div>
      )}

      {edit.reassignDialog}
      <TruckIftaDecalsDialog
        truckUuid={truckUuid}
        truckNumber={truck?.truck_number ?? null}
        open={iftaDecalsOpen}
        onOpenChange={setIftaDecalsOpen}
      />
    </div>
  );
}
