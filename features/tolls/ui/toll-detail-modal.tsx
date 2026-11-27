"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";

import { memo, useState, type ReactNode } from "react";
import { toast } from "sonner";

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
import { StatementCell } from "@/shared/ui";
import { getApiErrorMessage } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import type { TollTransactionRead } from "@/shared/api/generated/models";

import { useTollDetailQuery } from "../hooks/use-toll-detail-query";
import { useChargeTollMutation, useTollBillableMutation } from "../hooks/use-toll-mutations";
import { formatAgency, formatDateTime, formatMoney, formatPlate } from "../lib/formatters";
import {
  TOLL_ATTRIBUTION_LABELS,
  TOLL_OVERRIDE_LABELS,
  TOLL_PROVIDER_LABELS,
  isTollUnassigned,
  overrideToValue,
  valueToOverride,
  type TollOverrideValue,
} from "../model/labels";
import { ChargeTollDialog } from "./charge-toll-dialog";
import { TollAttributionBadge, TollChargebackBadge } from "./toll-badges";

/** Title of the disabled Charge button on a toll no company is filed for. */
const UNASSIGNED_CHARGE_HINT = "Not assigned to a company — assign it first.";

const OVERRIDE_ORDER: TollOverrideValue[] = ["contract", "bill", "waive"];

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
 * hugging its rows. The two columns rarely have the same number of fields, so
 * without it whichever column is shorter ends in a ragged gap.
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

/** Mirrors the loaded layout field-for-field: Crossing 10, Attribution 7, Chargeback 3. */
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
          <Skeleton className="h-8 w-28" />
          <SkeletonBlock rows={7} />
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-1">
          <Skeleton className="h-8 w-28" />
          <SkeletonBlock rows={3} grow />
        </div>
      </>
    }
  />
);

/**
 * Toll details — the modal counterpart of the fuel purchase one. Two columns of
 * grouped read-only fields over a footer carrying the only two writes this
 * screen owns: the chargeback override and "Charge to driver".
 *
 * Tolls have no money breakdown (a single `toll_charge`), so where fuel puts a
 * Money block this puts Attribution, and the charge sits in Crossing with the
 * rest of the statement line.
 *
 * Re-attributing to a different truck isn't here — that's the row's Edit action,
 * which runs `resolve`.
 */
export interface TollDetailModalProps {
  tollUuid: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TollDetailModal({ tollUuid, open, onOpenChange }: TollDetailModalProps) {
  const detailQuery = useTollDetailQuery(tollUuid);
  const [chargeOpen, setChargeOpen] = useState(false);

  const chargeMutation = useChargeTollMutation();
  const billableMutation = useTollBillableMutation();

  const data = detailQuery.data;
  const isCharged = Boolean(data?.charged);
  // `/charge` answers 409 on a toll with no company; the override still works
  // there, so only the Charge button is gated — and the driver picker behind
  // it never opens, since it ends in the same POST.
  const isUnassigned = data ? isTollUnassigned(data) : false;
  // Both writes (override + charge) are updates on the toll.
  const canUpdate = useCan(PERMISSIONS.TOLL_UPDATE);
  const isPending = chargeMutation.isPending || billableMutation.isPending;

  const onOverrideChange = (value: TollOverrideValue) => {
    if (!data || value === overrideToValue(data.billable_override)) return;
    billableMutation.mutate(
      { tollUuid: data.uuid, data: { override: valueToOverride(value) } },
      {
        onSuccess: () => toast.success("Chargeback override updated"),
        onError: (error) =>
          showErrorToast(getApiErrorMessage(error, "Failed to update the override")),
      },
    );
  };

  /**
   * `driver_uuid` is optional only when the toll already resolved to a driver;
   * without one the dialog collects it rather than letting the POST 422.
   */
  const onCharge = () => {
    if (!data || isUnassigned) return;
    if (!data.driver) {
      setChargeOpen(true);
      return;
    }
    chargeMutation.mutate(
      { tollUuid: data.uuid, data: {} },
      {
        onSuccess: () => {
          toast.success("Charged to the driver's balance");
          onOpenChange(false);
        },
        onError: (error) => showErrorToast(getApiErrorMessage(error, "Failed to charge the toll")),
      },
    );
  };

  return (
    <>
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
                {data ? formatMoney(data.toll_charge, data.currency) : "Toll details"}
              </DialogTitle>
              {data ? (
                <div className="flex shrink-0 items-center gap-1">
                  <TollAttributionBadge toll={data} />
                  <TollChargebackBadge toll={data} />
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
              Toll crossing details, chargeback override and charge action.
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
            <DetailPanelBody<TollTransactionRead>
              isLoading={detailQuery.isLoading}
              isError={detailQuery.isError}
              errorMessage="Failed to load the toll."
              detail={data}
              skeleton={<DetailSkeleton />}
              notFoundMessage="Toll not found"
              render={(toll) => (
                <Columns
                  left={
                    <>
                      <SectionHeading>Crossing</SectionHeading>
                      <FieldCard grow>
                        <Field
                          label="Provider"
                          value={TOLL_PROVIDER_LABELS[toll.provider] ?? toll.provider}
                        />
                        <Field label="Provider Txn ID" value={dash(toll.provider_txn_id)} />
                        <Field label="Agency" value={formatAgency(toll)} />
                        <Field label="Agency code" value={dash(toll.toll_agency_code)} />
                        <Field label="Entry Plaza" value={dash(toll.entry_plaza)} />
                        <Field label="Exit Plaza" value={dash(toll.exit_plaza)} />
                        <Field label="Entered" value={formatDateTime(toll.entry_at)} />
                        <Field label="Exited" value={formatDateTime(toll.exit_at)} />
                        <Field label="Posted" value={formatDateTime(toll.post_date)} />
                        <Field
                          label="Toll Charge"
                          value={formatMoney(toll.toll_charge, toll.currency)}
                        />
                      </FieldCard>
                    </>
                  }
                  right={
                    <>
                      <div className="flex shrink-0 flex-col gap-1">
                        <SectionHeading>Attribution</SectionHeading>
                        <FieldCard>
                          <Field
                            label="Company"
                            value={
                              toll.company ? (
                                toll.company.name
                              ) : (
                                <span className="text-amber-700 dark:text-amber-400">
                                  {TOLL_ATTRIBUTION_LABELS.unassigned}
                                </span>
                              )
                            }
                          />
                          <Field label="Plate" value={formatPlate(toll)} />
                          <Field label="Transponder" value={dash(toll.device_number)} />
                          <Field
                            label="Provider vehicle"
                            value={dash(toll.provider_vehicle_number)}
                          />
                          <Field label="Truck" value={toll.truck?.truck_number ?? "—"} />
                          <Field label="Driver" value={toll.driver?.name ?? "—"} />
                          <Field label="Cost Center" value={dash(toll.cost_center)} />
                        </FieldCard>
                      </div>

                      {/* The trailing block absorbs this column's slack, so whichever
                          side is shorter still bottoms out level with the other. */}
                      <div className="flex min-h-0 flex-1 flex-col gap-1">
                        <SectionHeading>Chargeback</SectionHeading>
                        <FieldCard grow>
                          <Field label="Who Pays" value={toll.billable ? "Driver" : "Company"} />
                          <Field
                            label="Override"
                            value={
                              toll.billable_override == null
                                ? "Follows the contract"
                                : toll.billable_override
                                  ? "Bill the driver"
                                  : "Waived"
                            }
                          />
                          {/* The backend swapped the raw charge-line id for the
                              payroll statement the charge landed on. */}
                          <Field
                            label="Statement"
                            value={
                              <StatementCell charged={toll.charged} statement={toll.statement} />
                            }
                          />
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
                {TOLL_OVERRIDE_LABELS[overrideToValue(data?.billable_override)]}
              </span>
            ) : (
              <Select
                value={overrideToValue(data?.billable_override)}
                onValueChange={(value) => onOverrideChange(value as TollOverrideValue)}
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
                      {TOLL_OVERRIDE_LABELS[value]}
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
                          ? "Waived — the company bears this toll."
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

      <ChargeTollDialog
        tollUuid={tollUuid}
        companyUuid={data?.company?.uuid ?? null}
        open={chargeOpen}
        onOpenChange={setChargeOpen}
      />
    </>
  );
}

export default memo(TollDetailModal);
