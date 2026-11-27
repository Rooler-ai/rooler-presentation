"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

import { breadcrumb, httpStatusOf } from "@/shared/lib";
import { formatPayRateBreakdown } from "@/shared/lib/pay-rate-breakdown";
import { Button } from "@/shared/ui/components/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Textarea } from "@/shared/ui/components/textarea";
import { showSuccessToast } from "@/shared/ui";

import type { TripLinehaul } from "../../api/trip";
import {
  useClearTripLinehaulOverrideMutation,
  useOverrideTripLinehaulMutation,
} from "../../hooks/use-trip-financials";
import { formatMoneyExact } from "./formatters";

export interface TripLinehaulRecalculateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tripUuid: string;
  /** The row being corrected — a team trip has one linehaul per driver. */
  entry: TripLinehaul;
  /** Names the row in the header ("Linehaul", or the driver on a team trip). */
  title: string;
}

/**
 * Recalculate a driver's linehaul while the trip is still ahead of payroll —
 * the same act as the settlement screen's Recalculate, one step earlier.
 *
 * Which endpoint answers it depends only on where the money currently lives:
 * before the trip is attached to a run this corrects the trip's own pending row
 * (`PATCH /trips/{uuid}/linehaul`), and the figure then survives every crew /
 * miles / status refresh and is what payroll later pays. Once attached, AP's
 * copy is authoritative and its own dialog takes over.
 *
 * Miles and broker gross are absent on purpose: unlike the settlement's frozen
 * copy, they are still the trip's live facts here and are edited on the trip
 * itself, not through a pay correction.
 */
export function TripLinehaulRecalculateDialog({
  open,
  onOpenChange,
  tripUuid,
  entry,
  title,
}: TripLinehaulRecalculateDialogProps) {
  const override = useOverrideTripLinehaulMutation();
  const reset = useClearTripLinehaulOverrideMutation();
  const isSaving = override.isPending || reset.isPending;

  const [driverPay, setDriverPay] = useState("");
  const [rateType, setRateType] = useState<"cpm" | "percentage" | "">("");
  const [rateValue, setRateValue] = useState("");
  const [cpmLoaded, setCpmLoaded] = useState("");
  const [cpmDeadhead, setCpmDeadhead] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!open) return;
    setDriverPay(entry.driver_pay ?? "");
    setRateType((entry.rate_type as "cpm" | "percentage" | null) ?? "");
    setRateValue(entry.rate_value ?? "");
    setCpmLoaded(entry.cpm_rates?.loaded != null ? String(entry.cpm_rates.loaded) : "");
    setCpmDeadhead(entry.cpm_rates?.deadhead != null ? String(entry.cpm_rates.deadhead) : "");
    setNote("");
  }, [open, entry]);

  // What the rate fields will claim once saved, so a pay that contradicts them
  // is visible before it is stored rather than after.
  const preview = formatPayRateBreakdown({
    rateType: rateType || null,
    rateValue: rateValue || null,
    cpmRates:
      cpmLoaded || cpmDeadhead
        ? { loaded: Number(cpmLoaded) || null, deadhead: Number(cpmDeadhead) || null }
        : null,
    loadedMiles: entry.loaded_miles,
    emptyMiles: entry.empty_miles,
    totalMiles: entry.total_miles,
    grossRate: entry.gross_rate,
  });

  const handleSave = async () => {
    const amount = driverPay.trim();
    if (!amount) return;
    try {
      await override.mutateAsync({
        tripUuid,
        driverUuid: entry.driver.uuid,
        driverPay: amount,
        rateType: rateType || undefined,
        // Mutually exclusive: a split contract has no single rate, a flat one no legs.
        rateValue:
          rateType === "cpm" && !cpmLoaded && !cpmDeadhead
            ? rateValue.trim() || undefined
            : rateType === "percentage"
              ? rateValue.trim() || undefined
              : undefined,
        cpmRates:
          rateType === "cpm" && (cpmLoaded || cpmDeadhead)
            ? {
                ...(cpmLoaded ? { loaded: Number(cpmLoaded) } : {}),
                ...(cpmDeadhead ? { deadhead: Number(cpmDeadhead) } : {}),
              }
            : undefined,
        note: note.trim(),
      });
      showSuccessToast("Trip recalculated.");
      onOpenChange(false);
    } catch (error) {
      // The mutation showed the server's own sentence — one of the stable
      // refusals (`linehaul_included`, `linehaul_not_pending`). The dialog stays
      // open so the figure can be corrected instead of retyped.
      breadcrumb("ui.dialog", "trip recalculate refused — dialog kept open", {
        status: httpStatusOf(error),
      });
    }
  };

  const handleReset = async () => {
    try {
      await reset.mutateAsync({ tripUuid, driverUuid: entry.driver.uuid });
      showSuccessToast("Pay reset to the contract figure.");
      onOpenChange(false);
    } catch (error) {
      // Same — the mutation already said why.
      breadcrumb("ui.dialog", "trip pay reset refused — dialog kept open", {
        status: httpStatusOf(error),
      });
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && isSaving) return;
        onOpenChange(next);
      }}
    >
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="gap-0 rounded-3xl p-0 sm:max-w-[520px]"
      >
        <div className="flex h-[54px] items-center justify-between border-b border-line px-4 py-3">
          <DialogTitle className="truncate text-xl leading-8 font-medium text-label">
            Recalculate {title}
          </DialogTitle>
          <DialogClose
            disabled={isSaving}
            className="text-base leading-5 font-medium text-status-red outline-none disabled:opacity-60"
          >
            Close
          </DialogClose>
        </div>

        <div className="flex max-h-[70vh] flex-col gap-4 overflow-y-auto p-4">
          <section className="flex flex-col gap-3">
            <h3 className="text-sm font-medium text-label">Money</h3>
            <Field
              label="Driver pay"
              value={driverPay}
              onChange={setDriverPay}
              disabled={isSaving}
            />
          </section>

          <section className="flex flex-col gap-3 border-t border-line pt-4">
            <h3 className="text-sm font-medium text-label">How it was reached</h3>

            <div className="flex flex-col gap-1.5">
              <Label className="text-xs text-label-secondary">Rate type</Label>
              <Select
                value={rateType || "none"}
                onValueChange={(v) => setRateType(v === "none" ? "" : (v as "cpm" | "percentage"))}
                disabled={isSaving}
              >
                <SelectTrigger className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Not stated</SelectItem>
                  <SelectItem value="cpm">Per mile</SelectItem>
                  <SelectItem value="percentage">Percentage</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {rateType === "percentage" ? (
              <Field
                label="Percent"
                value={rateValue}
                onChange={setRateValue}
                disabled={isSaving}
                placeholder="88"
              />
            ) : rateType === "cpm" ? (
              <div className="grid grid-cols-2 gap-3">
                <Field
                  label="Loaded $/mi"
                  value={cpmLoaded}
                  onChange={setCpmLoaded}
                  disabled={isSaving}
                  placeholder="0.88"
                />
                <Field
                  label="Deadhead $/mi"
                  value={cpmDeadhead}
                  onChange={setCpmDeadhead}
                  disabled={isSaving}
                  placeholder="0.65"
                />
                {!cpmLoaded && !cpmDeadhead ? (
                  <Field
                    label="Flat rate (cents)"
                    value={rateValue}
                    onChange={setRateValue}
                    disabled={isSaving}
                    placeholder="55"
                  />
                ) : null}
              </div>
            ) : null}

            {preview ? (
              <p className="rounded-[10px] border border-line bg-surface-secondary px-3 py-2 text-xs text-label-secondary">
                Will read: {preview}
                {driverPay ? ` = ${formatMoneyExact(Number(driverPay) || 0)}` : null}
              </p>
            ) : null}
          </section>

          <section className="flex flex-col gap-1.5 border-t border-line pt-4">
            <Label className="text-xs text-label-secondary">Why</Label>
            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={isSaving}
              rows={2}
              placeholder="e.g. renegotiated — agreed 88% on this one"
              className="resize-none text-sm"
            />
          </section>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-line p-4">
          {/* Only a figure that was set by hand has a contract number to fall
              back to — otherwise this is already the contract's. */}
          {entry.is_overridden ? (
            <Button
              type="button"
              variant="ghost"
              disabled={isSaving}
              className="h-9 rounded-xl"
              onClick={() => void handleReset()}
            >
              {reset.isPending ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
              Reset to contract
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button
              type="button"
              disabled={isSaving}
              onClick={() => onOpenChange(false)}
              className="h-9 w-25 rounded-xl border border-line bg-surface text-sm font-medium text-label hover:bg-surface-secondary disabled:opacity-60"
            >
              Cancel
            </button>
            <Button
              type="button"
              disabled={isSaving || !note.trim() || !driverPay.trim()}
              className="h-9 rounded-xl"
              onClick={() => void handleSave()}
            >
              {override.isPending ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
              Recalculate
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Label over the input. Format examples belong in the placeholder, not under it. */
function Field({
  label,
  value,
  onChange,
  placeholder,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label className="text-xs text-label-secondary">{label}</Label>
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        placeholder={placeholder}
        inputMode="decimal"
        className="h-9"
      />
    </div>
  );
}
