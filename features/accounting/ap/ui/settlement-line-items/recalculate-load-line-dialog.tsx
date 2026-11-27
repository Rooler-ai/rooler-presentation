"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

import { getErrorMessage } from "@/shared/lib/errors";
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
import { showErrorToast, showSuccessToast } from "@/shared/ui";
import { computePayFromRate, formatPayRateBreakdown } from "@/shared/lib/pay-rate-breakdown";
import type { PayrollLoadLineUpdate } from "@/shared/api/generated/models";

import { useCorrectLoadLineMutation } from "../../hooks/use-load-lines";
import { formatApMiles, formatApMoney } from "../../lib/formatters";
import type { LoadLineRow } from "../../model/load-line";

/** Blank stays blank — an untouched field is not sent, so it keeps its value. */
const numberOrUndefined = (value: string): string | undefined =>
  value.trim() === "" ? undefined : value.trim();

const sum = (a: string, b: string): number => (Number(a) || 0) + (Number(b) || 0);

/** A per-mile leg: blank is "no rate", while `0` is a real rate of zero. */
const legRate = (value: string): number | null => (value.trim() === "" ? null : Number(value));

/** Blank, or a plain non-negative decimal — the only shape the endpoint accepts. */
const isBlankOrDecimal = (value: string): boolean => /^(\d+\.?\d*|\.\d+)?$/.test(value.trim());

export interface RecalculateLoadLineDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dplUuid: string;
  payrollRunUuid: string;
  line: LoadLineRow | null;
  /**
   * Fired after the correction lands. This hook's own invalidations cover the
   * AP cache; a caller outside AP — the load page's Driver earnings panel,
   * which reads the same figure from `/trips/{uuid}/financials` — uses this to
   * refresh its own.
   */
  onCorrected?: () => void;
}

/**
 * Recalculate one trip's figures on a settlement.
 *
 * The endpoint stores exactly what it is given and derives nothing: `driver_pay`
 * is the money, and `rate_type` / `rate_value` / `cpm_rates` only *record how it
 * was reached*. Pay is not typed here: the dialog derives it from the rate and
 * the figures that rate is measured on, and sends both, so a correction never
 * stores a pay its own rate contradicts. Saving waits until the rate can price
 * the trip.
 *
 * Run totals recalculate server-side. Pending runs only — the caller gates it.
 */
export function RecalculateLoadLineDialog({
  open,
  onOpenChange,
  dplUuid,
  payrollRunUuid,
  line,
  onCorrected,
}: RecalculateLoadLineDialogProps) {
  const mutation = useCorrectLoadLineMutation();
  const isSaving = mutation.isPending;

  const [grossRate, setGrossRate] = useState("");
  const [loadedMiles, setLoadedMiles] = useState("");
  const [emptyMiles, setEmptyMiles] = useState("");
  const [rateType, setRateType] = useState<"cpm" | "percentage" | "">("");
  const [rateValue, setRateValue] = useState("");
  const [cpmLoaded, setCpmLoaded] = useState("");
  const [cpmDeadhead, setCpmDeadhead] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!open || !line) return;
    setGrossRate(line.gross_rate ?? "");
    setLoadedMiles(line.loaded_miles ?? "");
    setEmptyMiles(line.empty_miles ?? "");
    setRateType((line.rateType as "cpm" | "percentage" | null) ?? "");
    setRateValue(line.rateValue ?? "");
    setCpmLoaded(line.cpmRates?.loaded != null ? String(line.cpmRates.loaded) : "");
    setCpmDeadhead(line.cpmRates?.deadhead != null ? String(line.cpmRates.deadhead) : "");
    setNotes("");
  }, [open, line]);

  // `total_miles` is not settable — the server keeps it as loaded + empty.
  const totalMiles = sum(loadedMiles, emptyMiles);

  const loadedLeg = legRate(cpmLoaded);
  const deadheadLeg = legRate(cpmDeadhead);
  const hasLegs = loadedLeg !== null || deadheadLeg !== null;

  // A blank figure is "keep what is stored" to the endpoint, so it must not
  // price the trip as zero — it leaves the pay unknown until it is filled in.
  const rateInput = {
    rateType: rateType || null,
    rateValue: numberOrUndefined(rateValue) ?? null,
    cpmRates: hasLegs ? { loaded: loadedLeg, deadhead: deadheadLeg } : null,
    loadedMiles: numberOrUndefined(loadedMiles) ?? null,
    emptyMiles: numberOrUndefined(emptyMiles) ?? null,
    totalMiles: loadedMiles.trim() && emptyMiles.trim() ? String(totalMiles) : null,
    grossRate: numberOrUndefined(grossRate) ?? null,
  };
  const preview = formatPayRateBreakdown(rateInput);
  const driverPay = computePayFromRate(rateInput);

  // Each rate type shows only the figures its pay is measured on: a percentage
  // pays on the gross, a per-mile rate on the miles. Before a type is picked,
  // both are shown. A hidden field is not sent, so it keeps its stored value.
  const showGross = rateType !== "cpm";
  const showMiles = rateType !== "percentage";
  const showFlatRate = rateType === "cpm" && !hasLegs;

  const shownNumbers = [
    ...(showGross ? [grossRate] : []),
    ...(showMiles ? [loadedMiles, emptyMiles] : []),
    ...(rateType === "percentage" || showFlatRate ? [rateValue] : []),
    ...(rateType === "cpm" ? [cpmLoaded, cpmDeadhead] : []),
  ];
  const hasInvalidNumber = !shownNumbers.every(isBlankOrDecimal);
  const canSave = !isSaving && !!notes.trim() && driverPay !== null && !hasInvalidNumber;

  const changeRateType = (next: "cpm" | "percentage") => {
    // Percent and cents-per-mile share `rate_value`: carried across, 88% would
    // silently become 88c/mi. Returning to the line's own type restores its value.
    setRateValue(next === line?.rateType ? (line.rateValue ?? "") : "");
    setRateType(next);
  };

  const handleSave = async () => {
    if (!line) return;
    const data: PayrollLoadLineUpdate = {
      gross_rate: showGross ? numberOrUndefined(grossRate) : undefined,
      loaded_miles: showMiles ? numberOrUndefined(loadedMiles) : undefined,
      empty_miles: showMiles ? numberOrUndefined(emptyMiles) : undefined,
      driver_pay: driverPay === null ? undefined : driverPay.toFixed(2),
      rate_type: rateType || undefined,
      // Mutually exclusive: a split contract has no single rate, a flat one no legs.
      rate_value: showFlatRate ? numberOrUndefined(rateValue) : undefined,
      cpm_rates:
        rateType === "cpm" && hasLegs
          ? {
              ...(loadedLeg !== null ? { loaded: loadedLeg } : {}),
              ...(deadheadLeg !== null ? { deadhead: deadheadLeg } : {}),
            }
          : undefined,
      notes: notes.trim() || undefined,
    };
    if (rateType === "percentage") data.rate_value = numberOrUndefined(rateValue);

    try {
      await mutation.mutateAsync({ dplUuid, pllUuid: line.uuid, payrollRunUuid, data });
      showSuccessToast("Trip recalculated.");
      onCorrected?.();
      onOpenChange(false);
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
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
            Recalculate {line?.load_number ?? "trip"}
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
            <h3 className="text-sm font-medium text-label">How it was reached</h3>

            <div className="flex flex-col gap-1.5">
              <Label className="text-xs text-label-secondary">Rate type</Label>
              <Select
                value={rateType}
                onValueChange={(v) => changeRateType(v as "cpm" | "percentage")}
                disabled={isSaving}
              >
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="Select rate type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cpm">Per mile</SelectItem>
                  <SelectItem value="percentage">Percentage</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {rateType === "percentage" ? (
              <Field label="Percent" value={rateValue} onChange={setRateValue} placeholder="88" />
            ) : rateType === "cpm" ? (
              <div className="grid grid-cols-2 gap-3">
                <Field
                  label="Loaded $/mi"
                  value={cpmLoaded}
                  onChange={setCpmLoaded}
                  placeholder="0.88"
                />
                <Field
                  label="Deadhead $/mi"
                  value={cpmDeadhead}
                  onChange={setCpmDeadhead}
                  placeholder="0.65"
                />
                {showFlatRate ? (
                  <Field
                    label="Flat rate (cents)"
                    value={rateValue}
                    onChange={setRateValue}
                    placeholder="55"
                  />
                ) : null}
              </div>
            ) : null}

            {hasInvalidNumber ? (
              <p className="text-xs text-status-red">Use plain numbers, like 1250.50.</p>
            ) : driverPay !== null && preview ? (
              <p className="rounded-[10px] border border-line bg-surface-secondary px-3 py-2 text-xs text-label-secondary">
                Will read: {preview} = {formatApMoney(driverPay)}
              </p>
            ) : (
              <p className="text-xs text-label-tertiary">
                {rateType === "percentage"
                  ? "Enter the percent and the broker gross to work out the pay."
                  : rateType === "cpm"
                    ? "Enter the rate and its miles to work out the pay."
                    : "Pick a rate type to work out the pay."}
              </p>
            )}
          </section>

          <section className="flex flex-col gap-3 border-t border-line pt-4">
            <h3 className="text-sm font-medium text-label">Money</h3>
            <div className="grid grid-cols-2 gap-3">
              {showGross ? (
                <div className="col-span-2">
                  <Field label="Broker gross" value={grossRate} onChange={setGrossRate} />
                </div>
              ) : null}
              {showMiles ? (
                <>
                  <Field label="Loaded miles" value={loadedMiles} onChange={setLoadedMiles} />
                  <Field label="Empty miles" value={emptyMiles} onChange={setEmptyMiles} />
                </>
              ) : null}
            </div>
            {showMiles ? (
              <p className="text-xs text-label-tertiary">
                Total miles {formatApMiles(String(totalMiles))}
              </p>
            ) : null}
          </section>

          <section className="flex flex-col gap-1.5 border-t border-line pt-4">
            <Label className="text-xs text-label-secondary">Why</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={isSaving}
              rows={2}
              placeholder="e.g. renegotiated — agreed 88% on this one"
              className="resize-none text-sm"
            />
          </section>
        </div>

        <div className="flex justify-end gap-2 border-t border-line p-4">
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
            disabled={!canSave}
            className="h-9 rounded-xl"
            onClick={() => void handleSave()}
          >
            {isSaving ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
            Recalculate
          </Button>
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
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label className="text-xs text-label-secondary">{label}</Label>
      <Input
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-9 text-sm"
      />
    </div>
  );
}
