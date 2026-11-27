"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useMemo, type ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { NotesActivityTabs } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconArrowNarrowLeft, IconEdit02 } from "@/shared/ui/icons";
import { SectionRouteTabs } from "@/shared/ui/section-route-tabs";
import { useBreadcrumbLabel } from "@/shared/hooks/use-breadcrumb-label";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useVendorDetailQuery } from "@/entities/vendor";

import {
  VENDOR_DETAIL_TAB_PARAM,
  VENDOR_DETAIL_TABS,
  isVendorDetailTabValue,
  type VendorDetailTabValue,
} from "./vendor-detail-page-tabs";
import { VendorDetailsCard } from "./vendor-details-card";
import { VendorAddressEditCard } from "./edit/vendor-address-edit-card";
import { VendorBillingAddressEditCard } from "./edit/vendor-billing-address-edit-card";
import { VendorBillingEditCard } from "./edit/vendor-billing-edit-card";
import { VendorDetailsEditPanel } from "./edit/vendor-details-edit-panel";
import { useVendorEditMode } from "./edit/use-vendor-edit-mode";
import { VendorAddressCard } from "./main/vendor-address-card";
import { VendorBillingAddressCard } from "./main/vendor-billing-address-card";
import { VendorBillingCard } from "./main/vendor-billing-card";

export type VendorDetailPageViewProps = {
  vendorUuid: string;
  /** Back navigation (header arrow + error state button). */
  onBack: () => void;
  /**
   * That vendor's bill batches, under Main's cards. Composed in the widget
   * layer and passed in by the route — a feature may not import another (FSD).
   */
  billsSlot?: ReactNode;
  /** `FilesSection` for the rail's Files pill, injected from the app layer. */
  filesSlot?: ReactNode;
  /** Body of the HR tab (`VendorHrTab` — owns its own main column and rail). */
  hrSlot?: ReactNode;
  /** Body of the Work orders tab (a vendor-scoped `WorkOrdersTable`). */
  workOrdersSlot?: ReactNode;
};

/**
 * Vendor detail page (Figma 4065:89508): a 54px header (back arrow, name,
 * Edit/Cancel/Save) over the Main / Work orders / HR tab strip.
 *
 * Main is the broker page's one-screen layout: Address, Billing Address and
 * Billing side by side above the vendor's bills, beside a rail of Vendor
 * details and the Files / Activity / Notes switcher. The old General and
 * Contact cards folded into `VendorDetailsCard`, and the old Accounting tab
 * became the Bills section.
 */
export function VendorDetailPageView({
  vendorUuid,
  onBack,
  billsSlot,
  filesSlot,
  hrSlot,
  workOrdersSlot,
}: VendorDetailPageViewProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const { data: vendor, isLoading, isError } = useVendorDetailQuery(vendorUuid);
  useBreadcrumbLabel(vendorUuid, vendor?.name ?? null);

  const canUpdate = useCan(PERMISSIONS.VENDOR_UPDATE);
  const canReadWorkOrders = useCan(PERMISSIONS.WORK_ORDER_READ);
  // Any-of: the HR tab is owner contracts + referrals, each its own domain
  // (feedback has no block on it until its summary endpoint ships).
  const canReadOwnerContracts = useCan(PERMISSIONS.OWNER_CONTRACTS_READ);
  const canReadReferrals = useCan(PERMISSIONS.REFERRAL_REWARD_READ);
  const canReadHr = canReadOwnerContracts || canReadReferrals;

  // A tab whose data the member may not read is dropped from the strip, and a
  // deep link into it lands on Main — same rule as the driver detail page.
  const visibleTabs = useMemo(
    () =>
      VENDOR_DETAIL_TABS.filter((tab) =>
        tab.value === "work_orders" ? canReadWorkOrders : tab.value === "hr" ? canReadHr : true,
      ),
    [canReadWorkOrders, canReadHr],
  );
  const tabParam = searchParams.get(VENDOR_DETAIL_TAB_PARAM);
  const activeTab: VendorDetailTabValue =
    isVendorDetailTabValue(tabParam) && visibleTabs.some((tab) => tab.value === tabParam)
      ? tabParam
      : "main";

  const edit = useVendorEditMode(vendor);
  const { isEditing, cancelEditing } = edit;

  // Edit mode lives on the Main tab only; navigating away drops the draft.
  useEffect(() => {
    if (isEditing && activeTab !== "main") cancelEditing();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  // Each tab deep-links via `?tab=`, preserving any other params on the URL.
  const buildHref = useMemo(
    () => (tab: VendorDetailTabValue) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set(VENDOR_DETAIL_TAB_PARAM, tab);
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

  if (isLoading) {
    return (
      <div className="flex flex-1 flex-col gap-1 bg-surface-secondary">
        <Skeleton className="h-[54px] w-full" />
        <Skeleton className="h-15 w-full" />
        <div className="flex flex-1 gap-1">
          <Skeleton className="h-full flex-1" />
          <Skeleton className="h-full w-[412px]" />
        </div>
      </div>
    );
  }

  if (isError || !vendor) {
    return (
      <div className="m-4 flex flex-col items-start gap-3 rounded-lg border border-dashed border-line p-8">
        <p className="text-sm text-label-secondary">This vendor could not be loaded.</p>
        <Button variant="outline" onClick={onBack}>
          <IconArrowNarrowLeft className="mr-2 size-4" aria-hidden="true" /> Back to vendors
        </Button>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface-secondary">
      {/* Header — 54px, the height the vendors list header uses, so the rule
          under it stays put when you click a row and come back. The status
          pill lives in the rail's Vendor details card, not here. */}
      <header className="flex h-[54px] shrink-0 items-center justify-between gap-4 border-b border-line bg-surface px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <button type="button" onClick={onBack} aria-label="Back to vendors">
            <IconArrowNarrowLeft className="size-6 shrink-0 text-label" aria-hidden="true" />
          </button>
          <h1 className="truncate text-xl/8 font-medium text-label">{vendor.name || "Vendor"}</h1>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {edit.isEditing ? (
            <>
              <Button
                variant="outline"
                className="h-9 rounded-[10px] px-4"
                onClick={edit.cancelEditing}
                disabled={edit.isSaving}
              >
                Cancel
              </Button>
              <Button
                className="h-9 rounded-[10px] px-4"
                onClick={() => void edit.submitEdit()}
                disabled={edit.isSaving}
              >
                {edit.isSaving ? <Spinner className="size-4" /> : null}
                Save
              </Button>
            </>
          ) : activeTab === "main" && canUpdate ? (
            <Button
              variant="outline"
              className="h-9 rounded-[10px] px-3"
              onClick={edit.startEditing}
            >
              <IconEdit02 className="size-4" aria-hidden="true" />
              Edit
            </Button>
          ) : null}
        </div>
      </header>

      <SectionRouteTabs
        aria-label="Vendor sections"
        variant="card"
        tabs={tabs}
        activeHref={buildHref(activeTab)}
        className="shrink-0 bg-surface p-3"
      />

      {activeTab === "main" ? (
        /* The 4px `bg-surface-secondary` seams between the cards are the row's
           own `gap-1` showing through — no card draws a border of its own.

           `xl` is the one breakpoint the page turns on, as on the broker page:
           below it the rail stacks under the main column and the page scrolls
           as a whole (the rail is the only home of type / status / contact /
           files); at `xl` the two columns each own their height. */
        <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto bg-surface-secondary pt-1 xl:flex-row xl:overflow-hidden">
          {/* Edit mode keeps every block in the slot it occupies in view mode —
              each card swaps to its form counterpart, so pressing Edit
              rewrites fields in place instead of relaying them. */}
          <div
            className={cn(
              "@container flex flex-col gap-1 xl:min-h-0 xl:min-w-0 xl:flex-1",
              // No bills table to own the leftover height while editing, so at
              // `xl` the column itself takes the overflow a tall form produces.
              edit.isEditing && "xl:overflow-y-auto",
            )}
          >
            {/* Three across only once the column is wide enough for each card's
                two-up grid (Figma: 1244px column); a container query, since the
                column's width depends on the rail and the app sidebar. */}
            <div className="grid shrink-0 grid-cols-1 gap-1 @2xl:grid-cols-2 @5xl:grid-cols-3">
              {edit.isEditing ? (
                <>
                  <VendorAddressEditCard form={edit.forms.address} />
                  <VendorBillingAddressEditCard form={edit.forms.billingAddress} />
                  <VendorBillingEditCard form={edit.forms.billing} />
                </>
              ) : (
                <>
                  <VendorAddressCard vendor={vendor} />
                  <VendorBillingAddressCard vendor={vendor} />
                  <VendorBillingCard vendor={vendor} />
                </>
              )}
            </div>
            {/* Read-only and unrelated to the draft — hidden while editing. The
                grid scrolls inside its frame, so the frame needs a definite
                height: the leftover column at `xl`, a fixed block while stacked. */}
            {!edit.isEditing && billsSlot ? (
              <div className="flex h-[520px] shrink-0 flex-col xl:h-auto xl:min-h-0 xl:flex-1">
                {billsSlot}
              </div>
            ) : null}
          </div>

          <aside className="shrink-0 xl:w-[412px] xl:overflow-y-auto">
            <div className="flex flex-col gap-1 xl:min-h-full">
              {edit.isEditing ? (
                <VendorDetailsEditPanel
                  generalForm={edit.forms.general}
                  contactForm={edit.forms.contact}
                />
              ) : (
                <VendorDetailsCard vendor={vendor} />
              )}
              <NotesActivityTabs
                ownerUuid={vendorUuid}
                ownerType="vendors"
                filesSlot={filesSlot}
                className="flex-1 bg-surface px-4 pt-3 pb-4"
              />
            </div>
          </aside>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-surface-secondary pt-1">
          {activeTab === "hr" ? hrSlot : workOrdersSlot}
        </div>
      )}
    </div>
  );
}
