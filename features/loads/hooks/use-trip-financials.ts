"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useScopeKey } from "@/shared/tenancy";
import { getApiErrorMessage } from "@/shared/lib";
import type { PaymentFormValues, PaymentKind } from "@/shared/schemas";

import {
  addTripAccessoryLine,
  editTripAccessoryLine,
  removeTripAccessoryLine,
  addTripChargeLine,
  addTripPayLine,
  editTripChargeLine,
  editTripPayLine,
  getTripFinancials,
  removeTripChargeLine,
  removeTripPayLine,
  overrideTripLinehaul,
  clearTripLinehaulOverride,
} from "../api/trip";
import { loadsKeys } from "../api/query-keys";

/** Surfaces the server's own refusal sentence (`detail`), not a guess at it. */
const apiMessage = getApiErrorMessage;

/** Manual pay/charge lines of the trip (Driver earnings panel). */
export function useTripFinancialsQuery(tripUuid: string | null | undefined) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: loadsKeys.tripFinancials(scopeKey, tripUuid ?? "none"),
    queryFn: () => getTripFinancials(tripUuid as string),
    enabled: Boolean(scopeKey && tripUuid),
  });
}

interface SaveLineVars {
  tripUuid: string;
  kind: PaymentKind;
  /** Line being edited; absent = create. */
  lineUuid?: string;
  values: PaymentFormValues;
}

interface RemoveLineVars {
  tripUuid: string;
  kind: PaymentKind;
  lineUuid: string;
}

function useInvalidateTripFinancials() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return async (tripUuid: string) => {
    await queryClient.invalidateQueries({
      queryKey: loadsKeys.tripFinancials(scopeKey, tripUuid),
    });
    // Money ripples into the load detail (financials block) — refresh it too.
    queryClient.invalidateQueries({ queryKey: loadsKeys.all(scopeKey) });
  };
}

/** Create or update a pay/charge line from the Payment dialog. */
export function useSaveTripLineMutation() {
  const invalidate = useInvalidateTripFinancials();

  return useMutation({
    mutationFn: ({ tripUuid, kind, lineUuid, values }: SaveLineVars) => {
      // The trip schemas had no `financial_type_uuid`, so Pydantic discarded it
      // before the server saw it and every trip-created line came back untyped.
      // It is accepted on create *and* update now, so both send it — editing an
      // old untyped line is how those get their type.
      const data = {
        amount: values.amount,
        description: values.note?.trim() || null,
        financial_type_uuid: values.financial_type_uuid || undefined,
      };
      const create = {
        ...data,
        driver_uuid: values.driver_uuid,
      };
      if (kind === "accessory") {
        // An accessory is one thing worth one amount, split two ways: `amount`
        // is what it is worth, `driver_amount` the driver's cut, and
        // `adds_to_rate` decides whether the broker is billed. Blank cut means
        // the driver gets all of it.
        const accessory = {
          ...data,
          driver_amount: values.driver_amount?.trim() || values.amount,
          adds_to_rate: values.adds_to_rate ?? false,
        };
        return lineUuid
          ? editTripAccessoryLine(tripUuid, lineUuid, accessory)
          : addTripAccessoryLine(tripUuid, { ...accessory, driver_uuid: values.driver_uuid });
      }
      if (kind === "pay") {
        return lineUuid
          ? editTripPayLine(tripUuid, lineUuid, data)
          : addTripPayLine(tripUuid, create);
      }
      return lineUuid
        ? editTripChargeLine(tripUuid, lineUuid, data)
        : addTripChargeLine(tripUuid, create);
    },
    onSuccess: async (_data, { tripUuid, kind, lineUuid }) => {
      await invalidate(tripUuid);
      toast.success(
        lineUuid
          ? "Line updated"
          : kind === "pay"
            ? "Pay line added"
            : kind === "accessory"
              ? "Accessory added"
              : "Charge line added",
      );
    },
    onError: (error) => showErrorToast(apiMessage(error, "Failed to save the line")),
  });
}

/** Delete a pay/charge line (behind the panel's confirm dialog). */
export function useRemoveTripLineMutation() {
  const invalidate = useInvalidateTripFinancials();

  return useMutation({
    mutationFn: ({ tripUuid, kind, lineUuid }: RemoveLineVars) =>
      kind === "accessory"
        ? removeTripAccessoryLine(tripUuid, lineUuid)
        : kind === "pay"
          ? removeTripPayLine(tripUuid, lineUuid)
          : removeTripChargeLine(tripUuid, lineUuid),
    onSuccess: async (_data, { tripUuid }) => {
      await invalidate(tripUuid);
      toast.success("Line removed");
    },
    onError: (error) => showErrorToast(apiMessage(error, "Failed to remove the line")),
  });
}

/**
 * Set a driver's linehaul by hand, or drop that figure back to the contract
 * (BAC-353).
 *
 * The linehaul is not a line the panel can edit — the server re-freezes it from
 * the contract on every crew / miles / status change — so this is the one place
 * a person may set the money, and it is honoured by the refresh and by payroll
 * generation afterwards. Both calls return the fresh row, and both invalidate
 * the same caches a pay-line edit does: the figure feeds the load's financials
 * as well as the panel.
 */
export function useOverrideTripLinehaulMutation() {
  const invalidate = useInvalidateTripFinancials();

  return useMutation({
    mutationFn: ({
      tripUuid,
      driverUuid,
      driverPay,
      rateType,
      rateValue,
      cpmRates,
      note,
    }: {
      tripUuid: string;
      driverUuid: string;
      driverPay: string;
      /** Record of how the figure was reached — never used to compute it. */
      rateType?: "cpm" | "percentage";
      rateValue?: string;
      cpmRates?: { loaded?: number; deadhead?: number };
      note?: string;
    }) =>
      overrideTripLinehaul(tripUuid, {
        driver_uuid: driverUuid,
        driver_pay: driverPay,
        ...(rateType ? { rate_type: rateType } : {}),
        ...(rateValue ? { rate_value: rateValue } : {}),
        ...(cpmRates ? { cpm_rates: cpmRates } : {}),
        ...(note ? { note } : {}),
      }),
    onSuccess: (_data, { tripUuid }) => invalidate(tripUuid),
    onError: (error) => showErrorToast(apiMessage(error, "Failed to recalculate the trip")),
  });
}

export function useClearTripLinehaulOverrideMutation() {
  const invalidate = useInvalidateTripFinancials();

  return useMutation({
    mutationFn: ({ tripUuid, driverUuid }: { tripUuid: string; driverUuid: string }) =>
      clearTripLinehaulOverride(tripUuid, driverUuid),
    onSuccess: (_data, { tripUuid }) => invalidate(tripUuid),
    onError: (error) => showErrorToast(apiMessage(error, "Failed to reset the driver's pay")),
  });
}
