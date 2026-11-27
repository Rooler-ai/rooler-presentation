"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Input } from "@/shared/ui/components/input";
import { Textarea } from "@/shared/ui/components/textarea";
import { DateField } from "@/shared/ui/date-field";
import { EntitySelect, type EntityType } from "@/shared/ui/entity-select";
import {
  FloatingLabel,
  floatingFieldFloatedPadding,
  floatingFieldInputClassName,
  floatingFieldMultiClassName,
  floatingFieldSelectClassName,
} from "@/shared/ui/floating-label-field";
import { sanitizeArPaidAmountInput, sanitizeQuantityInput } from "@/shared/schemas";
import { cn } from "@/shared/lib/cn";
import { getErrorMessage } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showErrorToast, showSuccessToast } from "@/shared/ui";
import { RecurringChargedPer, RecurringDeductionFrequency } from "@/shared/api/generated/models";

import {
  useCreateRecurringChargeMutation,
  useUpdateRecurringChargeMutation,
} from "../hooks/use-recurring-charge-mutations";
import { useRecurringChargeEnrolledQuery } from "../hooks/use-recurring-charges-query";
import {
  ALREADY_ON_CHARGE_HINT,
  alreadyEnrolledRecords,
  enrolledUuidsOf,
  splitEnrolled,
} from "../lib/enrolled";
import { titleCase } from "../lib/formatters";
import {
  emptyRecurringChargeFormValues,
  recurringChargeFormSchema,
  recurringChargeFormValuesToCreate,
  recurringChargeFormValuesToUpdate,
  recurringChargeRowToFormValues,
  recurringChargeValuesForChargedPer,
  type RecurringChargeFormValues,
} from "../lib/recurring-charge-form.schema";
import {
  CHARGED_PER_OPTIONS,
  isPerMileCharge,
  type RecurringChargeRow,
  type RecurringChargeTargetKind,
} from "../model/recurring-charge";

const FREQUENCY_OPTIONS = Object.values(RecurringDeductionFrequency);

/** Which of the statement's miles each per-mile choice is charged over. */
const PER_MILE_MILES: Partial<Record<RecurringChargedPer, string>> = {
  [RecurringChargedPer.mile]: "trip miles (loaded and deadhead)",
  [RecurringChargedPer.loaded_mile]: "loaded trip miles",
  [RecurringChargedPer.empty_mile]: "empty (deadhead) trip miles",
};

/** Rate keystrokes: digits, one dot, four decimals — the precision the backend keeps. */
const sanitizeRateInput = (raw: string): string => {
  const [whole, ...rest] = sanitizeQuantityInput(raw).split(".");
  return rest.length > 0 ? `${whole}.${rest.join("").slice(0, 4)}` : (whole ?? "");
};

/** Which array field, label, and entity source the unpinned create picker uses per target kind. */
const TARGET_PICKER: Record<
  RecurringChargeTargetKind,
  {
    fieldName: "driver_uuids" | "truck_uuids" | "trailer_uuids";
    label: string;
    entityType: EntityType;
    // A charge records which truck/trailer it's about, not handing the
    // vehicle out to a driver — one already assigned to a driver is the
    // normal case here, not a reason to block it (mirrors every other
    // "which vehicle is this about" picker, e.g. edit-toll-dialog.tsx).
    params?: Record<string, unknown>;
  }
> = {
  driver: { fieldName: "driver_uuids", label: "Drivers", entityType: "driver" },
  truck: {
    fieldName: "truck_uuids",
    label: "Trucks",
    entityType: "truck",
    params: { allowUnavailable: true },
  },
  trailer: {
    fieldName: "trailer_uuids",
    label: "Trailers",
    entityType: "trailer",
    params: { allowUnavailable: true },
  },
};

export type RecurringChargeFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When set, the dialog edits this record; otherwise it creates a new one. */
  deduction?: RecurringChargeRow | null;
  /**
   * Create the charge for exactly this driver and hide the picker — for callers
   * opened from a driver's own screen (the Add-driver wizard's Contract step),
   * where "which driver" is already the context, not a question.
   */
  driverUuid?: string;
  /**
   * Create the charge for exactly this truck/trailer and hide the picker — for
   * the vehicle Finances tab, where the target is the page's own subject, not
   * a question. Company-paid, unlike a driver deduction: it becomes a
   * scheduled payment rather than a payroll deduction. At most one of
   * `driverUuid` / `truckUuid` / `trailerUuid` is set by any one caller.
   */
  truckUuid?: string;
  trailerUuid?: string;
  /**
   * Which unpinned picker to show on create when none of `driverUuid` /
   * `truckUuid` / `trailerUuid` is set — the Settings recurring-charges page
   * has one tab per target and needs "New" to create the tab's own kind.
   * Ignored once one of the pinned props is set, or while editing (the
   * target is not re-assignable). Defaults to `"driver"`.
   */
  targetKind?: RecurringChargeTargetKind;
  /** Fired after a successful create/update, so the caller can refresh its list. */
  onSaved?: () => void;
};

/**
 * New / edit recurring deduction — the design-refresh dialog (Figma
 * 1296:94643): 440px, a 54px title bar with a red Close, float-label 50px
 * fields, and the actions on a ruled footer.
 */
export function RecurringChargeFormDialog({
  open,
  onOpenChange,
  deduction = null,
  driverUuid,
  truckUuid,
  trailerUuid,
  targetKind = "driver",
  onSaved,
}: RecurringChargeFormDialogProps) {
  const isEdit = Boolean(deduction);
  const isPinned = !isEdit && Boolean(driverUuid || truckUuid || trailerUuid);
  // What the create picker shows when nothing is pinned — the edit case
  // reads the record's own target instead, since it's not re-assignable.
  const createTargetKind = truckUuid ? "truck" : trailerUuid ? "trailer" : targetKind;
  // Vehicle-targeted charges are company-paid, not a payroll deduction —
  // "charge" in the chrome instead of "deduction" for those.
  const isVehicleTarget = isEdit
    ? Boolean(deduction?.truck_uuid || deduction?.trailer_uuid)
    : createTargetKind !== "driver";
  const recordNoun = isVehicleTarget ? "recurring charge" : "recurring deduction";
  const createMutation = useCreateRecurringChargeMutation();
  const updateMutation = useUpdateRecurringChargeMutation();
  const isSaving = createMutation.isPending || updateMutation.isPending;

  const form = useForm<RecurringChargeFormValues>({
    resolver: zodResolver(recurringChargeFormSchema),
    defaultValues: emptyRecurringChargeFormValues(),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const chargedPer = form.watch("charged_per");
  const isPerMile = isPerMileCharge(chargedPer);

  /**
   * A driver, truck or trailer holds one active charge of a type: a create
   * naming someone who has it makes nothing and answers 409. So once the type
   * is picked the form asks who is on it (`…/enrolled`) and rules them out up
   * front — greyed in the picker with "Already on this charge", unticked if
   * they were ticked before the type was chosen, and a pinned target (the
   * driver's or the vehicle's own screen) blocks the save with the reason.
   */
  const targetField = TARGET_PICKER[createTargetKind].fieldName;
  const targetNoun = TARGET_PICKER[createTargetKind].label.toLowerCase();
  const financialTypeUuid = form.watch("financial_type_uuid");
  const canReadEnrolled = useCan(PERMISSIONS.AP_PAYROLL_READ);
  const enrolledQuery = useRecurringChargeEnrolledQuery(financialTypeUuid, {
    enabled: open && !isEdit && canReadEnrolled,
  });
  const enrolledUuids = useMemo(
    () => enrolledUuidsOf(enrolledQuery.data, createTargetKind),
    [enrolledQuery.data, createTargetKind],
  );
  const blockedTargets = useMemo(
    () => ({ values: enrolledUuids, hint: ALREADY_ON_CHARGE_HINT }),
    [enrolledUuids],
  );
  const pinnedUuid = driverUuid ?? truckUuid ?? trailerUuid;
  const isPinnedEnrolled =
    isPinned && pinnedUuid !== undefined && enrolledUuids.includes(pinnedUuid);
  /** How many ticked targets the last answer took out — said under the picker. */
  const [untickedCount, setUntickedCount] = useState(0);

  useEffect(() => {
    if (isEdit || isPinned || enrolledUuids.length === 0) return;
    const { free, taken } = splitEnrolled(form.getValues(targetField), enrolledUuids);
    if (taken.length === 0) return;
    form.setValue(targetField, free, { shouldDirty: true });
    setUntickedCount(taken.length);
  }, [enrolledUuids, isEdit, isPinned, targetField, form]);

  /**
   * Switching "Charged per" clears what the new choice does not read, so an
   * amount, a quantity or a rate typed for the other kind is never submitted.
   */
  const handleChargedPerChange = (value: string) => {
    const chosen = CHARGED_PER_OPTIONS.find((option) => option.value === value)?.value;
    if (!chosen) return;
    const next = recurringChargeValuesForChargedPer(form.getValues(), chosen);
    form.setValue("charged_per", next.charged_per, { shouldDirty: true });
    form.setValue("amount", next.amount);
    form.setValue("rate", next.rate);
    form.setValue("quantity", next.quantity);
    form.setValue("frequency", next.frequency);
    form.setValue("truck_uuids", next.truck_uuids);
    form.setValue("trailer_uuids", next.trailer_uuids);
    form.clearErrors(["amount", "rate", "quantity", "frequency", "driver_uuids"]);
  };

  // Recurring semantics differ from charge/pay lines: `amount` is the per-unit
  // rate and each period fires amount × quantity — preview that product.
  const [watchAmount, watchQuantity] = form.watch(["amount", "quantity"]);
  const perPeriod =
    Number(watchAmount) > 0 && Number(watchQuantity) > 0
      ? (Number(watchAmount) * Number(watchQuantity)).toLocaleString("en-US", {
          style: "currency",
          currency: "USD",
        })
      : null;

  useEffect(() => {
    if (!open) return;
    setUntickedCount(0);
    if (deduction) {
      form.reset(recurringChargeRowToFormValues(deduction));
      return;
    }
    form.reset({
      ...emptyRecurringChargeFormValues(),
      ...(driverUuid ? { driver_uuids: [driverUuid] } : {}),
      ...(truckUuid ? { truck_uuids: [truckUuid] } : {}),
      ...(trailerUuid ? { trailer_uuids: [trailerUuid] } : {}),
    });
  }, [open, deduction, driverUuid, truckUuid, trailerUuid, form]);

  const submit = form.handleSubmit(async (values) => {
    if (isPinnedEnrolled) return;
    try {
      if (deduction) {
        await updateMutation.mutateAsync({
          recUuid: deduction.uuid,
          data: recurringChargeFormValuesToUpdate(values),
        });
        showSuccessToast(`Recurring ${isVehicleTarget ? "charge" : "deduction"} updated.`);
      } else {
        await createMutation.mutateAsync(recurringChargeFormValuesToCreate(values));
        showSuccessToast(`Recurring ${isVehicleTarget ? "charge" : "deduction"} created.`);
      }
      onSaved?.();
      onOpenChange(false);
    } catch (error: unknown) {
      // Two people creating the same charge at once get past the pre-check:
      // the refusal names who is on it. The sentence is toasted as it is; the
      // named ones of this form's kind are unticked and said under the picker,
      // and the list of who is enrolled is read again.
      const records = alreadyEnrolledRecords(error);
      if (records) {
        const named = records.filter((record) => record.type === createTargetKind);
        if (!isPinned && named.length > 0) {
          const taken = new Set(named.map((record) => record.uuid));
          form.setValue(
            targetField,
            form.getValues(targetField).filter((uuid) => !taken.has(uuid)),
            { shouldDirty: true },
          );
          form.setError(targetField, {
            type: "already_enrolled",
            message: `${ALREADY_ON_CHARGE_HINT}: ${named.map((record) => record.label).join(", ")}. Unticked — nothing was created.`,
          });
          setUntickedCount(0);
        }
        void enrolledQuery.refetch();
      }
      showErrorToast(getErrorMessage(error));
    }
  });

  /**
   * The dialog renders through a portal, and React bubbles events up the
   * component tree rather than the DOM — a caller that mounts this inside its
   * own `<form>` would otherwise see saving a charge submit that form too.
   */
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.stopPropagation();
    void submit(event);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && isSaving) return;
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="gap-0 rounded-3xl p-0 sm:max-w-[440px]"
      >
        <div className="flex h-[54px] items-center justify-between border-b border-line px-4 py-3">
          <DialogTitle className="text-xl leading-8 font-medium text-label">
            {isEdit ? `Edit ${recordNoun}` : `New ${recordNoun}`}
          </DialogTitle>
          <DialogClose
            disabled={isSaving}
            className="text-base leading-5 font-medium text-status-red outline-none disabled:opacity-60"
          >
            Close
          </DialogClose>
        </div>

        <Form {...form}>
          <form onSubmit={handleSubmit} noValidate>
            <div className="flex max-h-[70vh] flex-col gap-2 overflow-y-auto border-b border-line p-4">
              {isEdit || isPinned ? null : (
                <FormField
                  control={form.control}
                  name={TARGET_PICKER[createTargetKind].fieldName}
                  render={({ field }) => (
                    <FormItem className="group relative">
                      <FloatingLabel floated={field.value.length > 0} floatOnFocus={false}>
                        {TARGET_PICKER[createTargetKind].label}
                      </FloatingLabel>
                      <FormControl>
                        {/* One create call now seeds the same deduction for a whole
                            crew — the separate bulk endpoint is gone. */}
                        <EntitySelect
                          multiple
                          entityType={TARGET_PICKER[createTargetKind].entityType}
                          params={TARGET_PICKER[createTargetKind].params}
                          value={field.value}
                          onChange={(uuids) => {
                            setUntickedCount(0);
                            field.onChange(uuids);
                          }}
                          blocked={blockedTargets}
                          disabled={isSaving}
                          placeholder=""
                          className={cn(
                            floatingFieldMultiClassName,
                            field.value.length > 0 && floatingFieldFloatedPadding,
                          )}
                        />
                      </FormControl>
                      {untickedCount > 0 ? (
                        <p className="text-xs text-label-secondary">
                          {untickedCount === 1
                            ? `1 of the ${targetNoun} was unticked: already on an active charge of this type.`
                            : `${untickedCount} of the ${targetNoun} were unticked: already on an active charge of this type.`}
                        </p>
                      ) : null}
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              {/* The label is the financial type's name. Not editable on an existing
                  charge: re-typing it would rewrite the label on every statement it
                  has already produced. */}
              {isEdit ? null : (
                <FormField
                  control={form.control}
                  name="financial_type_uuid"
                  render={({ field }) => (
                    <FormItem className="group relative">
                      <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false}>
                        Type
                      </FloatingLabel>
                      <FormControl>
                        <EntitySelect
                          entityType="financial_type"
                          params={{ category: "deduction" }}
                          value={field.value || null}
                          onChange={(uuid) => {
                            setUntickedCount(0);
                            field.onChange(uuid ?? "");
                          }}
                          disabled={isSaving}
                          placeholder=""
                          className={cn(
                            floatingFieldSelectClassName,
                            field.value && floatingFieldFloatedPadding,
                          )}
                        />
                      </FormControl>
                      {isPinnedEnrolled ? (
                        <p className="text-xs text-status-red">
                          {createTargetKind === "driver"
                            ? "This driver"
                            : `This ${createTargetKind}`}{" "}
                          is already on an active charge of this type. Stop that one first, or pick
                          another type.
                        </p>
                      ) : null}
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem className="group relative">
                    <FloatingLabel floated={Boolean(field.value)}>Description</FloatingLabel>
                    <FormControl>
                      <Input
                        {...field}
                        disabled={isSaving}
                        className={cn(
                          floatingFieldInputClassName,
                          field.value && floatingFieldFloatedPadding,
                        )}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Per-mile is a driver deduction only — a truck or a trailer has no
                  statement to take miles from, so their charges stay flat and the
                  choice is not offered. Fixed once the charge exists. */}
              {isVehicleTarget ? null : (
                <FormField
                  control={form.control}
                  name="charged_per"
                  render={({ field }) => (
                    <FormItem className="group relative">
                      <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false}>
                        Charged per
                      </FloatingLabel>
                      <Select
                        value={field.value}
                        onValueChange={handleChargedPerChange}
                        disabled={isSaving || isEdit}
                      >
                        <FormControl>
                          <SelectTrigger
                            className={cn(
                              floatingFieldSelectClassName,
                              field.value && floatingFieldFloatedPadding,
                            )}
                          >
                            <SelectValue placeholder="" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {CHARGED_PER_OPTIONS.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {isEdit ? (
                        <p className="text-xs text-label-tertiary">
                          To change it, stop this charge and create a new one.
                        </p>
                      ) : null}
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              {isPerMile ? (
                <FormField
                  control={form.control}
                  name="rate"
                  render={({ field }) => (
                    <FormItem className="group relative">
                      <FloatingLabel floated={Boolean(field.value)}>Rate per mile</FloatingLabel>
                      <FormControl>
                        <Input
                          {...field}
                          inputMode="decimal"
                          disabled={isSaving}
                          onChange={(e) => field.onChange(sanitizeRateInput(e.target.value))}
                          className={cn(
                            floatingFieldInputClassName,
                            field.value && floatingFieldFloatedPadding,
                          )}
                        />
                      </FormControl>
                      <p className="text-xs text-label-tertiary">
                        Charged on every statement of the driver, for that statement&apos;s own{" "}
                        {PER_MILE_MILES[chargedPer]}. Odometer and ELD miles are not used.
                      </p>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ) : (
                <div className="flex gap-2">
                  <FormField
                    control={form.control}
                    name="amount"
                    render={({ field }) => (
                      <FormItem className="group relative flex-1">
                        <FloatingLabel floated={Boolean(field.value)}>Amount</FloatingLabel>
                        <FormControl>
                          <Input
                            {...field}
                            inputMode="decimal"
                            disabled={isSaving}
                            onChange={(e) =>
                              field.onChange(sanitizeArPaidAmountInput(e.target.value))
                            }
                            className={cn(
                              floatingFieldInputClassName,
                              field.value && floatingFieldFloatedPadding,
                            )}
                          />
                        </FormControl>
                        <FormMessage />

                        <FormField
                          control={form.control}
                          name="quantity"
                          render={({ field }) => (
                            <FormItem className="group relative flex-1">
                              <FloatingLabel floated={Boolean(field.value)}>
                                Quantity (optional)
                              </FloatingLabel>
                              <FormControl>
                                <Input
                                  {...field}
                                  inputMode="decimal"
                                  disabled={isSaving}
                                  onChange={(e) =>
                                    field.onChange(sanitizeQuantityInput(e.target.value))
                                  }
                                  className={cn(
                                    floatingFieldInputClassName,
                                    field.value && floatingFieldFloatedPadding,
                                  )}
                                />
                              </FormControl>
                              {perPeriod ? (
                                <p className="text-xs text-label-tertiary">
                                  Charges {perPeriod} each period
                                </p>
                              ) : null}
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="frequency"
                    render={({ field }) => (
                      <FormItem className="group relative flex-1">
                        <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false}>
                          Frequency
                        </FloatingLabel>
                        <Select
                          value={field.value}
                          onValueChange={field.onChange}
                          disabled={isSaving}
                        >
                          <FormControl>
                            <SelectTrigger
                              className={cn(
                                floatingFieldSelectClassName,
                                field.value && floatingFieldFloatedPadding,
                              )}
                            >
                              <SelectValue placeholder="" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {FREQUENCY_OPTIONS.map((freq) => (
                              <SelectItem key={freq} value={freq}>
                                {titleCase(freq)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              )}

              <div className="flex gap-2">
                <FormField
                  control={form.control}
                  name="effective_from"
                  render={({ field }) => (
                    <FormItem className="group relative flex-1">
                      <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false}>
                        Effective from
                      </FloatingLabel>
                      <FormControl>
                        <DateField
                          value={field.value}
                          onChange={field.onChange}
                          disabled={isSaving}
                          placeholder=""
                          iconPosition="end"
                          className={cn(
                            floatingFieldSelectClassName,
                            field.value && floatingFieldFloatedPadding,
                          )}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="effective_to"
                  render={({ field }) => (
                    <FormItem className="group relative flex-1">
                      <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false}>
                        Effective to
                      </FloatingLabel>
                      <FormControl>
                        <DateField
                          value={field.value}
                          onChange={field.onChange}
                          // The schema rejects an end before the start; the
                          // calendar greys those days out first.
                          min={form.watch("effective_from") || undefined}
                          disabled={isSaving}
                          placeholder=""
                          iconPosition="end"
                          className={cn(
                            floatingFieldSelectClassName,
                            field.value && floatingFieldFloatedPadding,
                          )}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem className="group relative">
                    <FloatingLabel floated={Boolean(field.value)}>Note</FloatingLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        disabled={isSaving}
                        className="h-[110px] resize-none rounded-[14px] border-line px-3 pt-6 pb-2 text-sm font-medium text-label shadow-none"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="flex justify-end gap-2 p-4">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => onOpenChange(false)}
                className="h-9 w-25 rounded-xl border border-line bg-surface text-sm font-medium text-label hover:bg-surface-secondary disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving || isPinnedEnrolled}
                className="h-9 w-25 rounded-xl bg-primary text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-60"
              >
                {isSaving ? "Saving…" : isEdit ? "Save" : "Add charge"}
              </button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
