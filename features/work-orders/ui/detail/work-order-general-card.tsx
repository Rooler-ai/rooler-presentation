"use client";

import { toast } from "sonner";

import { TagControl } from "@/entities/tag";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  CompanyBadge,
  DetailSideCard,
  DetailSideCardRow,
  OutlineStatusBadge,
  useShowCompanyColumn,
} from "@/shared/ui";
import { IconCopy06 } from "@/shared/ui/icons";
import { showErrorToast } from "@/shared/ui/toast-helpers";

import {
  getPaymentTypeLabel,
  getWorkOrderStatusInfo,
  getWorkOrderTypeLabel,
  WORK_ORDER_PRIORITY_CONFIG,
} from "../../model/status-config";
import type { WorkOrderRead } from "../../model/types";

const dash = (v: string | null | undefined) => (v && v.trim() !== "" ? v : "—");

/**
 * "General" card of the work order detail page's aside (view mode, Figma
 * 6559:143925): the status as the outline pill in the title row (the broker /
 * driver / vendor cards' precedent), then the record's classification, where
 * the issue is, and billing identifiers as `DetailSideCard` rows. "Shop" is
 * `wo.site` (the company shop site it's done at); "Location" is `wo.location`
 * (free text for roadside / other repairs, wherever the operator says the
 * problem is) — not the shop's own geocoded address, which is the map card's
 * business; the frame leaves the row out, it stays because the field is real
 * and edited on this card's edit panel. The frame's "Phone" row has no source
 * (the vendor summary carries no phone) and is left out. Billing lives here
 * rather than its own card in the top row: a third fixed-width card there
 * fought the map for space at narrower viewports, and rows in a single aside
 * list don't have that problem. Parts/labor/subtotal/fee/total are the Line
 * Items section's own totals, not repeated here. Tags write immediately (not
 * part of the edit-mode diff), same precedent as the truck sidebar's Tags row.
 */
export function WorkOrderGeneralCard({
  workOrder: wo,
  className,
}: {
  workOrder: WorkOrderRead;
  className?: string;
}) {
  const status = getWorkOrderStatusInfo(wo.status);
  const canUpdate = useCan(PERMISSIONS.WORK_ORDER_UPDATE);
  // A deep link opened across several companies names the carrier; one company says it already.
  const showCompany = useShowCompanyColumn();
  const priorityInfo = wo.priority
    ? WORK_ORDER_PRIORITY_CONFIG.find((p) => p.value === wo.priority)
    : null;

  return (
    <DetailSideCard
      title="General"
      className={className}
      contentClassName="gap-1.5"
      action={
        <OutlineStatusBadge
          wide
          // The status configs are hex (shared with the board's dot), hence inline.
          label={<span style={{ color: status.color }}>{status.label}</span>}
        />
      }
    >
      <DetailSideCardRow label="Work order number">{dash(wo.work_order_number)}</DetailSideCardRow>
      {showCompany ? (
        <DetailSideCardRow label="Company">
          <CompanyBadge company={wo.company} />
        </DetailSideCardRow>
      ) : null}
      <DetailSideCardRow label="Priority">{priorityInfo?.label ?? "—"}</DetailSideCardRow>
      <DetailSideCardRow label="Type">
        {getWorkOrderTypeLabel(wo.work_order_type)}
      </DetailSideCardRow>
      <DetailSideCardRow label="Category">{dash(wo.procedure?.category?.name)}</DetailSideCardRow>
      <DetailSideCardRow label="Procedure">{dash(wo.procedure?.name)}</DetailSideCardRow>
      {/* Kept even after the site is deleted: it's where the work happened. */}
      <DetailSideCardRow label="Shop">{dash(wo.site?.name)}</DetailSideCardRow>
      <DetailSideCardRow label="Location">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate">{dash(wo.location)}</span>
          {wo.location ? (
            <button
              type="button"
              aria-label="Copy location"
              className="shrink-0 text-label-tertiary hover:text-label"
              onClick={() => {
                void navigator.clipboard
                  .writeText(wo.location ?? "")
                  .then(() => toast.success("Location copied."))
                  .catch(() => showErrorToast("Could not copy to clipboard."));
              }}
            >
              <IconCopy06 className="size-4" aria-hidden="true" />
            </button>
          ) : null}
        </span>
      </DetailSideCardRow>
      <DetailSideCardRow label="Vendor">{dash(wo.vendor?.name)}</DetailSideCardRow>
      <DetailSideCardRow label="Payment type">
        {wo.payment_type ? getPaymentTypeLabel(wo.payment_type) : "—"}
      </DetailSideCardRow>
      <DetailSideCardRow label="Invoice ID">{dash(wo.invoice_id)}</DetailSideCardRow>
      <DetailSideCardRow label="Reference number">{dash(wo.reference_number)}</DetailSideCardRow>
      <DetailSideCardRow label="Bill">{dash(wo.bill?.reference_number)}</DetailSideCardRow>
      <DetailSideCardRow label="Tags" className="items-start">
        <TagControl ownerType="work_orders" ownerUuid={wo.uuid} disabled={!canUpdate} />
      </DetailSideCardRow>
    </DetailSideCard>
  );
}
