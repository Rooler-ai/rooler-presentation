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
import { useScopeKey } from "@/shared/tenancy";

import { useTrailerDetailQuery } from "../../hooks";
import { useTrailersRealtime } from "../../realtime/use-trailers-realtime";
import { TrailerDetailsEditPanel } from "./edit/trailer-details-edit-panel";
import { TrailerEditMain } from "./edit/trailer-edit-main";
import { useTrailerEditMode } from "./edit/use-trailer-edit-mode";
import { TrailerMainTab } from "./main/trailer-main-tab";
import { TrailerDetailPageHeader } from "./trailer-detail-page-header";
import {
  TRAILER_DETAIL_TABS,
  TRAILER_DETAIL_TAB_PARAM,
  isTrailerDetailTabValue,
  type TrailerDetailTabValue,
} from "./trailer-detail-page-tabs";
import { TrailerDetailSidebar } from "./trailer-detail-sidebar";

/**
 * Slots that lay out their own scroll regions — a body column beside a rail,
 * each scrolling on its own, the way the Main tab's content and sidebar do.
 */
const SELF_SCROLLING_SLOT_TABS = new Set<TrailerDetailTabValue>(["finances", "maintenance"]);

export type TrailerDetailPageViewProps = {
  trailerUuid: string;
  /** Where the back arrow goes — the trailers table. */
  backHref: string;
  /**
   * Per-tab body slots, composed in the widget layer and passed in by the
   * route (same contract as the truck detail page). A tab without a slot
   * renders the coming-soon placeholder — replace each as its section lands.
   */
  financesSlot?: ReactNode;
  maintenanceSlot?: ReactNode;
  documentsSlot?: ReactNode;
  ptiSlot?: ReactNode;
  inspectionsSlot?: ReactNode;
  claimsSlot?: ReactNode;
  historySlot?: ReactNode;
  /**
   * Company actions for the header's ⋮ menu (Assign / Transfer / Unassign),
   * composed in the widget layer like the tab slots.
   */
  headerMenuSlot?: ReactNode;
  /**
   * What the body shows when the trailer answers 404 under the selection — the
   * widget-composed "moved" state that can offer "Show in <company>". The
   * History tab keeps rendering through a 404: its company periods are
   * filtered by access, not by the selection. Absent → the generic
   * not-in-selection fallback.
   */
  notFoundSlot?: ReactNode;
  /**
   * The Main-tab sidebar's Documents checklist (the document-slots widget's
   * rail card), injected from the app layer: a feature may not import a widget.
   */
  sidebarDocumentsSlot?: ReactNode;
};

/**
 * Trailer detail page (Figma 2044:164505): 54px header over the section tab
 * strip, then the active tab's content. The Main tab splits into two columns —
 * its content plus the right sidebar (trailer details, AI insights, notes &
 * activity); every other tab renders full width.
 *
 * A tab with no slot renders the coming-soon placeholder so the information
 * architecture matches the design; each gets its body as it is built, the way
 * the truck page's tabs landed one at a time.
 */
export function TrailerDetailPageView({
  trailerUuid,
  backHref,
  financesSlot,
  maintenanceSlot,
  documentsSlot,
  ptiSlot,
  inspectionsSlot,
  claimsSlot,
  historySlot,
  headerMenuSlot,
  notFoundSlot,
  sidebarDocumentsSlot,
}: TrailerDetailPageViewProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const { data: trailer, isLoading, isError, error } = useTrailerDetailQuery(trailerUuid);
  // A move to another company (here or in another tab) re-reads the trailer: an
  // unassign or a transfer out of the selection lands on the "moved" state.
  useTrailersRealtime(useScopeKey());
  const isNotFound = isError && isNotFoundError(error);
  // The Documents tab and the rail checklist refetch on `document_slots.changed`.
  useDocumentSlotsRealtime({ type: "trailer", uuid: trailerUuid });

  useBreadcrumbLabel(trailerUuid, trailer?.trailer_number ?? null);

  const tabParam = searchParams.get(TRAILER_DETAIL_TAB_PARAM);
  // Tabs whose data the member may not read are dropped from the strip, and a
  // deep link into one of them lands on Main instead of a 403 waterfall.
  const granted = usePermissions();
  const visibleTabs = useMemo(
    () =>
      TRAILER_DETAIL_TABS.filter((tab) =>
        hasAnyPermission(
          granted,
          "requiredPermissions" in tab ? tab.requiredPermissions : undefined,
        ),
      ),
    [granted],
  );
  const activeTab: TrailerDetailTabValue =
    isTrailerDetailTabValue(tabParam) && visibleTabs.some((tab) => tab.value === tabParam)
      ? tabParam
      : "main";

  const canUpdate = useCan(PERMISSIONS.TRAILER_UPDATE);
  const edit = useTrailerEditMode(trailer);
  const { isEditing, cancelEditing } = edit;

  // Edit mode lives on the Main tab only; navigating away drops the draft.
  useEffect(() => {
    if (isEditing && activeTab !== "main") cancelEditing();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  // Each tab deep-links via `?tab=`, preserving any other params on the URL.
  const buildHref = useMemo(
    () => (tab: TrailerDetailTabValue) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set(TRAILER_DETAIL_TAB_PARAM, tab);
      return `${pathname}?${params.toString()}`;
    },
    [pathname, searchParams],
  );

  const tabs = useMemo(
    () =>
      visibleTabs.map((tab) => ({
        href: buildHref(tab.value),
        label: tab.label,
        icon: tab.icon,
      })),
    [buildHref, visibleTabs],
  );

  const activeTabMeta = TRAILER_DETAIL_TABS.find((tab) => tab.value === activeTab)!;

  const slots: Partial<Record<TrailerDetailTabValue, ReactNode>> = {
    finances: financesSlot,
    maintenance: maintenanceSlot,
    documents: documentsSlot,
    pti: ptiSlot,
    inspections: inspectionsSlot,
    claims: claimsSlot,
    history: historySlot,
  };

  return (
    // The tenant shell pads every page; this frame runs edge to edge so the
    // header and the tab strip span the full content width, as in Figma.
    <div className="-mx-4 -my-4 flex min-h-0 flex-1 flex-col md:-mx-6 lg:-mx-8 lg:-my-6">
      <TrailerDetailPageHeader
        name={trailer?.trailer_number ?? "Trailer"}
        backHref={backHref}
        trailerUuid={trailerUuid}
        isEditing={edit.isEditing}
        onStartEdit={trailer && canUpdate && activeTab === "main" ? edit.startEditing : undefined}
        onCancelEdit={edit.cancelEditing}
        onSaveEdit={() => void edit.submitEdit()}
        isSaving={edit.isSaving}
        menuSlot={headerMenuSlot}
      />

      <SectionRouteTabs
        aria-label="Trailer sections"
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
             trailer was moved to a company that is not selected, or it is gone.
             The fallback offers the first remedy — widening the selection. */
          <NotInSelectionFallback
            title="Trailer not found in the selected companies"
            description="This trailer may have been moved to a company that isn't selected, or it was deleted."
            backHref={backHref}
            className="flex-1"
          />
        ) : (
          <div className="flex h-64 items-center justify-center text-muted-foreground">
            Could not load this trailer.
          </div>
        )
      ) : isLoading || !trailer ? (
        <div className="p-4">
          <DetailSkeleton rows={8} />
        </div>
      ) : activeTab === "main" ? (
        <div className="flex min-h-0 flex-1 gap-1 bg-surface-secondary pt-1">
          <div className="min-w-0 flex-1 overflow-y-auto">
            <div className="flex min-h-full flex-col">
              {/* Edit mode shows only what the trailer can change — the stats
                  strip and the Location & tracking card are read-only surfaces
                  (truck-page pattern). */}
              {edit.isEditing ? (
                <TrailerEditMain edit={edit} />
              ) : (
                <TrailerMainTab trailer={trailer} />
              )}
            </div>
          </div>
          {/* Trailer details / AI insights / notes belong to the Main tab only —
              every other section owns the full width and brings its own rail. */}
          <aside className="hidden w-[380px] shrink-0 overflow-y-auto lg:block xl:w-[412px]">
            {/* Edit mode reduces the sidebar to the Trailer details form, the
                truck page's pattern. */}
            {edit.isEditing ? (
              <TrailerDetailsEditPanel trailer={trailer} form={edit.forms.details} />
            ) : (
              <TrailerDetailSidebar trailer={trailer} documentsSlot={sidebarDocumentsSlot} />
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
          {slots[activeTab] ?? (
            <div className="flex min-h-full flex-1 flex-col bg-surface p-4">
              <DetailTabPlaceholder label={activeTabMeta.label} icon={activeTabMeta.icon} />
            </div>
          )}
        </div>
      )}

      {edit.reassignDialog}
    </div>
  );
}
