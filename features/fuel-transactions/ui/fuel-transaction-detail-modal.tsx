"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";

import { memo, type ReactNode } from "react";
import { toast } from "sonner";

import { FUEL_CARD_NETWORK_LABELS, FUEL_PRODUCT_LABELS } from "@/entities/fuel";
import { Button } from "@/shared/ui/components/button";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { DetailPanelBody } from "@/shared/ui/detail-shell";
import { CellCopyButton, copyToClipboardWithToast } from "@/shared/ui";
import { cn } from "@/shared/lib/cn";
import { getApiErrorMessage } from "@/shared/lib";
import type { FuelTransactionRead } from "@/shared/api/generated/models";

import { useFuelTransactionDetailQuery } from "../hooks/use-fuel-transaction-detail-query";
import {
  useChargeFuelTransactionMutation,
  useFuelTransactionBillableMutation,
} from "../hooks/use-fuel-transaction-mutations";
import { formatDateTime, formatGallons, formatMoney } from "../lib/formatters";
import {
  FUEL_ATTRIBUTION_LABELS,
  FUEL_OVERRIDE_LABELS,
  isFuelTransactionUnassigned,
  overrideToValue,
  valueToOverride,
  type FuelOverrideValue,
} from "../model/labels";
import { FuelAttributionBadge, FuelChargebackBadge } from "./fuel-transaction-badges";

/** Title of the disabled Charge button on a purchase no company is filed for. */
const UNASSIGNED_CHARGE_HINT = "Not assigned to a company — assign it first.";

const OVERRIDE_ORDER: FuelOverrideValue[] = ["contract", "bill", "waive"];

const dash = (value: string | null | undefined): string =>
  value && value.trim() !== "" ? value : "—";

/** One `label: value` line inside a grouped card. */
const Field = ({ label, value }: { label: string; value: ReactNode }) => (
  <div className="flex items-start gap-3">
    <span className="w-[120px] shrink-0 text-label-secondary">{label}:</span>
    <span className="min-w-0 flex-1 break-words text-label">{value}</span>
  </div>
);

/**
 * `grow` makes the tinted block absorb its column's leftover height instead of
 * hugging its rows (Figma 1234:81886 — `flex-[1_0_0]`). The two columns rarely
 * have the same number of fields, so without it whichever column is shorter
 * ends in a ragged gap; with it the blocks bottom out on the same line and the
 * slack shows up as padding inside the shorter one.
 */
const FieldCard = ({ children, grow = false }: { children: ReactNode; grow?: boolean }) => (
  <div
    className={cn(
      "flex flex-col gap-1 rounded-xl border border-line bg-surface-card p-3 text-sm leading-5",
      grow && "flex-1",
    )}
  >
    {children}
  </div>
);

const SectionHeading = ({ children }: { children: ReactNode }) => (
  <h2 className="shrink-0 text-xl leading-8 font-medium text-label">{children}</h2>
);

/**
 * The two-column shell. Both the loaded body and the skeleton render through it
 * so the placeholder can't drift out of shape when the real layout changes.
 *
 * `items-stretch` is what levels the columns: the row takes the taller one's
 * height and the other stretches to match, giving its trailing block room to
 * grow into.
 */
const Columns = ({ left, right }: { left: ReactNode; right: ReactNode }) => (
  <div className="flex flex-col md:flex-row md:items-stretch">
    <div className="flex min-h-0 flex-1 flex-col gap-1 border-b border-line p-4">{left}</div>
    <div className="flex min-h-0 flex-1 flex-col gap-2 border-b border-line p-4 md:border-l">
      {right}
    </div>
  </div>
);

const SkeletonField = () => (
  <div className="flex items-start gap-3">
    <Skeleton className="h-5 w-[120px] shrink-0" />
    <Skeleton className="h-5 w-20" />
  </div>
);

const SkeletonBlock = ({ rows, grow = false }: { rows: number; grow?: boolean }) => (
  <FieldCard grow={grow}>
    {Array.from({ length: rows }).map((_, index) => (
      <SkeletonField key={index} />
    ))}
  </FieldCard>
);

/** Mirrors the loaded layout field-for-field: Purchase 10, Money 5, Attribution 4. */
const DetailSkeleton = () => (
  <Columns
    left={
      <>
        <Skeleton className="h-8 w-28 shrink-0" />
        <SkeletonBlock rows={10} grow />
      </>
    }
    right={
      <>
        <div className="flex shrink-0 flex-col gap-1">
          <Skeleton className="h-8 w-20" />
          <SkeletonBlock rows={5} />
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-1">
          <Skeleton className="h-8 w-28" />
          <SkeletonBlock rows={4} grow />
        </div>
      </>
    }
  />
);

const stationLine = (txn: FuelTransactionRead): string =>
  dash(
    [txn.station_name, [txn.city, txn.state].filter(Boolean).join(", ")]
      .filter(Boolean)
      .join(" — "),
  );

/**
 * Purchase details (Figma 1230:81298) — a modal, not the drawer this used to be:
 * two columns of grouped read-only fields over a footer that carries the only
 * two writes this screen owns, the chargeback override and "Charge to driver".
 *
 * Re-attributing to a different driver isn't here — that's the row's Edit
 * action, which runs `resolve`.
 *
 * The Figma frame's section headings ("Note" / "Files") are copy-paste leftovers
 * from another screen; the fields under them are Purchase / Money / Attribution,
 * so the headings follow the content.
 */
export interface FuelTransactionDetailModalProps {
  txnUuid: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function FuelTransactionDetailModal({
  txnUuid,
  open,
  onOpenChange,
}: FuelTransactionDetailModalProps) {
  const detailQuery = useFuelTransactionDetailQuery(txnUuid);

  const chargeMutation = useChargeFuelTransactionMutation();
  const billableMutation = useFuelTransactionBillableMutation();

  const data = detailQuery.data;
  const isCharged = Boolean(data?.charged);
  // `/charge` answers 409 on a purchase with no company; the override still
  // works there, so only the Charge button is gated.
  const isUnassigned = data ? isFuelTransactionUnassigned(data) : false;
  // Both writes (override + charge) are updates on the purchase.
  const canUpdate = useCan(PERMISSIONS.FUEL_TRANSACTION_UPDATE);
  const isPending = chargeMutation.isPending || billableMutation.isPending;

  const onOverrideChange = (value: FuelOverrideValue) => {
    if (!data || value === overrideToValue(data.billable_override)) return;
    billableMutation.mutate(
      { txnUuid: data.uuid, data: { override: valueToOverride(value) } },
      {
        onSuccess: () => toast.success("Chargeback override updated"),
        onError: (error) =>
          showErrorToast(getApiErrorMessage(error, "Failed to update the override")),
      },
    );
  };

  const onCharge = () => {
    if (!data || isUnassigned) return;
    chargeMutation.mutate(
      { txnUuid: data.uuid, data: {} },
      {
        onSuccess: () => {
          toast.success("Charged to the driver's fuel balance");
          onOpenChange(false);
        },
        onError: (error) =>
          showErrorToast(getApiErrorMessage(error, "Failed to charge the purchase")),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[90vh] flex-col gap-0 overflow-hidden rounded-[24px] p-0 sm:max-w-4xl"
      >
        {/* `flex-row` overrides DialogHeader's stacked default via tailwind-merge. */}
        <DialogHeader className="flex h-[54px] shrink-0 flex-row items-center justify-between border-b border-line px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            {/* The title carries the dialog's accessible name, so it stays
                mounted while loading — only its styling goes visually hidden. */}
            <DialogTitle
              className={cn(
                "truncate text-xl leading-8 font-medium text-label",
                !data && "sr-only",
              )}
            >
              {data ? formatMoney(data.net_amount, data.currency) : "Purchase details"}
            </DialogTitle>
            {data ? (
              <div className="flex shrink-0 items-center gap-1">
                <FuelAttributionBadge txn={data} />
                <FuelChargebackBadge txn={data} />
              </div>
            ) : (
              <div className="flex items-center gap-2" aria-hidden>
                <Skeleton className="h-8 w-24" />
                <Skeleton className="h-6 w-20 rounded-lg" />
                <Skeleton className="h-6 w-28 rounded-lg" />
              </div>
            )}
          </div>
          <DialogDescription className="sr-only">
            Fuel purchase details, chargeback override and charge action.
          </DialogDescription>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="shrink-0 cursor-pointer text-base leading-5 font-medium text-status-red"
          >
            Close
          </button>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <DetailPanelBody<FuelTransactionRead>
            isLoading={detailQuery.isLoading}
            isError={detailQuery.isError}
            errorMessage="Failed to load the purchase."
            detail={data}
            skeleton={<DetailSkeleton />}
            notFoundMessage="Purchase not found"
            render={(txn) => (
              <Columns
                left={
                  <>
                    <SectionHeading>Purchase</SectionHeading>
                    <FieldCard grow>
                      <Field
                        label="Network"
                        value={FUEL_CARD_NETWORK_LABELS[txn.provider] ?? txn.provider}
                      />
                      <Field label="Provider Txn ID" value={dash(txn.provider_txn_id)} />
                      <Field
                        label="Card"
                        value={
                          <span className="flex items-center gap-2">
                            <span className="min-w-0 truncate font-mono">{txn.card_number}</span>
                            <CellCopyButton
                              onCopy={() =>
                                void copyToClipboardWithToast(txn.card_number, "Card number")
                              }
                              ariaLabel="Copy card number"
                            />
                          </span>
                        }
                      />
                      <Field
                        label="Product"
                        value={FUEL_PRODUCT_LABELS[txn.product] ?? txn.product}
                      />
                      <Field label="Quantity" value={formatGallons(txn.quantity)} />
                      <Field
                        label="Price / Gal"
                        value={formatMoney(txn.unit_price, txn.currency)}
                      />
                      <Field label="Station" value={stationLine(txn)} />
                      <Field label="Swiped At" value={formatDateTime(txn.transaction_at)} />
                      <Field label="Posted" value={formatDateTime(txn.post_date)} />
                      <Field
                        label="Odometer"
                        value={txn.odometer != null ? txn.odometer.toLocaleString("en-US") : "—"}
                      />
                    </FieldCard>
                  </>
                }
                right={
                  <>
                    <div className="flex shrink-0 flex-col gap-1">
                      <SectionHeading>Money</SectionHeading>
                      <FieldCard>
                        <Field
                          label="Pump Total (Retail)"
                          value={formatMoney(txn.retail_amount, txn.currency)}
                        />
                        <Field
                          label="Discount"
                          value={formatMoney(txn.discount_amount, txn.currency)}
                        />
                        <Field label="Fees" value={formatMoney(txn.fee_amount, txn.currency)} />
                        <Field label="Misc" value={formatMoney(txn.misc_amount, txn.currency)} />
                        <Field
                          label="Net (Invoiced)"
                          value={formatMoney(txn.net_amount, txn.currency)}
                        />
                      </FieldCard>
                    </div>

                    {/* The trailing block absorbs this column's slack, so whichever
                        side is shorter still bottoms out level with the other. */}
                    <div className="flex min-h-0 flex-1 flex-col gap-1">
                      <SectionHeading>Attribution</SectionHeading>
                      <FieldCard grow>
                        <Field
                          label="Company"
                          value={
                            txn.company ? (
                              txn.company.name
                            ) : (
                              <span className="text-amber-700 dark:text-amber-400">
                                {FUEL_ATTRIBUTION_LABELS.unassigned}
                              </span>
                            )
                          }
                        />
                        <Field label="Driver" value={txn.driver?.full_name ?? "—"} />
                        <Field label="Truck" value={txn.truck?.truck_number ?? "—"} />
                        <Field label="Who Pays" value={txn.billable ? "Driver" : "Company"} />
                      </FieldCard>
                    </div>
                  </>
                }
              />
            )}
          />
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 p-4">
          {!canUpdate ? (
            <span className="flex h-9 items-center text-sm text-label">
              {FUEL_OVERRIDE_LABELS[overrideToValue(data?.billable_override)]}
            </span>
          ) : (
            <Select
              value={overrideToValue(data?.billable_override)}
              onValueChange={(value) => onOverrideChange(value as FuelOverrideValue)}
              disabled={!data || isCharged || isPending}
            >
              <SelectTrigger
                className="h-9 w-[180px] rounded-[10px] border-line bg-surface-card shadow-none"
                aria-label="Chargeback override"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {OVERRIDE_ORDER.map((value) => (
                  <SelectItem key={value} value={value}>
                    {FUEL_OVERRIDE_LABELS[value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-9 w-[132px] cursor-pointer rounded-xl shadow-none"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            {canUpdate ? (
              <Button
                type="button"
                className="h-9 w-[132px] cursor-pointer rounded-xl shadow-none"
                onClick={onCharge}
                disabled={!data || isCharged || isUnassigned || !data.billable || isPending}
                title={
                  isCharged
                    ? "Already charged — delete its charge line to un-charge."
                    : isUnassigned
                      ? UNASSIGNED_CHARGE_HINT
                      : data && !data.billable
                        ? "Waived — the company bears this purchase."
                        : undefined
                }
              >
                {chargeMutation.isPending ? "Charging…" : "Charge to driver"}
              </Button>
            ) : null}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default memo(FuelTransactionDetailModal);
