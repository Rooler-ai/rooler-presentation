"use client";

import { useEffect, useRef, type ChangeEvent, type FormEvent } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { RateType } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import {
  DateField,
  EditManagerField,
  EntitySelect,
  FloatingLabel,
  floatingFieldFloatedPadding,
  floatingFieldInputClassName,
  floatingFieldSelectClassName,
} from "@/shared/ui";
import { Input } from "@/shared/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import {
  CONTRACT_TYPE_LABELS,
  CONTRACT_TYPE_VALUES,
  contractTermsSchema,
  deriveRateTypeFromContractType,
  emptyContractTermsValues,
  type ContractTermsFormValues,
} from "@/shared/schemas";

import { useDriverDetailQuery } from "@/features/drivers";

import {
  COMPANY_BOUND_ASSIGNMENT_FIELDS,
  type ContractStepAssignmentValues,
} from "../model/contract-assignment";
import { DriverChargesSection } from "./driver-charges-section";

export const CONTRACT_FORM_ID = "add-driver-contract";

/**
 * Contract terms (the canonical shared schema) plus the optional assignment the
 * step patches onto the driver. Assignment stays outside `contractTermsSchema`
 * because it lives on the driver record, not the contract.
 */
const contractStepSchema = contractTermsSchema.and(
  z.object({
    current_truck_uuid: z.string(),
    current_trailer_uuid: z.string(),
    current_dispatcher_uuid: z.string(),
    managing_team_uuid: z.string(),
  }),
);

export type ContractStepValues = ContractTermsFormValues & ContractStepAssignmentValues;

export const contractStepDefaults: ContractStepValues = {
  ...emptyContractTermsValues,
  current_truck_uuid: "",
  current_trailer_uuid: "",
  current_dispatcher_uuid: "",
  managing_team_uuid: "",
};

/** The float-label field on the card's grey needs an explicit white fill. */
const fieldClass = floatingFieldInputClassName;
const selectClass = floatingFieldSelectClassName;

const filterDecimal = (onChange: (value: string) => void) => (e: ChangeEvent<HTMLInputElement>) =>
  onChange(e.target.value.replace(/[^\d.]/g, ""));

const filterInteger = (onChange: (value: string) => void) => (e: ChangeEvent<HTMLInputElement>) =>
  onChange(e.target.value.replace(/[^\d]/g, ""));

export type ContractStepProps = {
  /** The driver created in step 1 — charges are scoped to them. */
  driverUuid: string;
  onSubmit: (values: ContractStepValues) => Promise<void> | void;
  /** Once the contract exists the terms are a read-only record of what was sent. */
  readOnly?: boolean;
  /**
   * The company the units must belong to, when it is not the driver's own — a
   * Rehire moves a pool driver into the company the operator picks. `null` =
   * not chosen yet (the unit pickers stay disabled). Absent = the driver's.
   */
  companyUuid?: string | null;
};

/**
 * Contract — step 2 of the Add-driver wizard (Figma 1296:93835): the pay
 * contract, the optional truck / trailer / dispatcher assignment, and the
 * driver's recurring charges.
 */
export function ContractStep({
  driverUuid,
  onSubmit,
  readOnly = false,
  companyUuid: companyUuidOverride,
}: ContractStepProps) {
  // A unit must CURRENTLY be at the driver's company or the PATCH is a 400
  // (ADR 0007) — the pickers are told which company so they list only its
  // units (`params.companyUuid`).
  const { data: driver } = useDriverDetailQuery(driverUuid);
  const companyUuid =
    companyUuidOverride !== undefined ? companyUuidOverride : (driver?.company?.uuid ?? null);
  const form = useForm<ContractStepValues>({
    resolver: zodResolver(contractStepSchema) as unknown as Resolver<ContractStepValues>,
    defaultValues: contractStepDefaults,
    mode: "onTouched",
    reValidateMode: "onChange",
  });

  // A unit picked for one company is a 400 under another, and a dispatcher or
  // team may have no access to it: a different target company (the Rehire
  // pick) empties the whole assignment.
  const { setValue } = form;
  const unitCompanyRef = useRef(companyUuid);
  useEffect(() => {
    if (unitCompanyRef.current === companyUuid) return;
    unitCompanyRef.current = companyUuid;
    for (const field of COMPANY_BOUND_ASSIGNMENT_FIELDS) setValue(field, "");
  }, [companyUuid, setValue]);

  const contractType = form.watch("contract_type");
  // Rate type isn't asked for — it follows from the contract type (Company CPM
  // pays per mile, everything else a percentage of gross), same as the
  // standalone contract form and the hire dialog.
  const rateType = deriveRateTypeFromContractType(contractType);
  useEffect(() => {
    form.setValue("rate_type", rateType);
  }, [form, rateType]);

  const isPercentage = rateType === RateType.percentage;

  /**
   * Once the contract exists its terms are frozen and blank in this form, so
   * validating them would only block the assignment — the one thing still
   * editable here — from being saved.
   */
  const handleSubmit = readOnly
    ? (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        void onSubmit(form.getValues());
      }
    : form.handleSubmit(onSubmit);

  return (
    // Charges sit beside the form, not inside it: they are their own records,
    // and a dialog rendered under a `<form>` bubbles its submit up the React
    // tree — clicking "Add charge" was signing off the contract.
    <div className="mx-auto flex w-full max-w-[480px] flex-col gap-4">
      <Form {...form}>
        <form
          id={CONTRACT_FORM_ID}
          onSubmit={handleSubmit}
          className="flex flex-col gap-4"
          noValidate
        >
          <div className="flex flex-col gap-1.5">
            <FormField
              control={form.control}
              name="contract_type"
              render={({ field }) => (
                <FormItem className="group relative">
                  <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false}>
                    Contract type
                  </FloatingLabel>
                  <Select
                    value={field.value || undefined}
                    onValueChange={field.onChange}
                    disabled={readOnly}
                  >
                    <FormControl>
                      <SelectTrigger
                        className={cn(selectClass, field.value && floatingFieldFloatedPadding)}
                      >
                        <SelectValue placeholder="" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {CONTRACT_TYPE_VALUES.map((type) => (
                        <SelectItem key={type} value={type}>
                          {CONTRACT_TYPE_LABELS[type]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex gap-1.5">
              <FormField
                control={form.control}
                name="contract_number"
                render={({ field }) => (
                  <FormItem className="group relative flex-1">
                    <FloatingLabel floated={Boolean(field.value)}>Contract number</FloatingLabel>
                    <FormControl>
                      <Input
                        {...field}
                        autoComplete="off"
                        disabled={readOnly}
                        className={cn(fieldClass, field.value && floatingFieldFloatedPadding)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="hold_weeks"
                render={({ field }) => (
                  <FormItem className="group relative flex-1">
                    <FloatingLabel floated={Boolean(field.value)}>Hold weeks</FloatingLabel>
                    <FormControl>
                      <Input
                        {...field}
                        inputMode="numeric"
                        onChange={filterInteger(field.onChange)}
                        disabled={readOnly}
                        className={cn(fieldClass, field.value && floatingFieldFloatedPadding)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="termination_notice_days"
              render={({ field }) => (
                <FormItem className="group relative">
                  <FloatingLabel floated={Boolean(field.value)}>
                    Termination notice, days
                  </FloatingLabel>
                  <FormControl>
                    <Input
                      {...field}
                      value={field.value ?? ""}
                      inputMode="numeric"
                      onChange={filterInteger(field.onChange)}
                      disabled={readOnly}
                      className={cn(fieldClass, field.value && floatingFieldFloatedPadding)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Percentage contracts have no per-mile rate — the design only draws
              the CPM pair, but the shared schema requires a percentage for
              every non-`company_cpm` type, so the field has to be reachable. */}
            {isPercentage ? (
              <FormField
                control={form.control}
                name="rate_value"
                render={({ field }) => (
                  <FormItem className="group relative">
                    <FloatingLabel floated={Boolean(field.value)}>
                      Percentage of gross
                    </FloatingLabel>
                    <FormControl>
                      <Input
                        {...field}
                        inputMode="decimal"
                        onChange={filterDecimal(field.onChange)}
                        disabled={readOnly}
                        className={cn(fieldClass, field.value && floatingFieldFloatedPadding)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : (
              <div className="flex gap-1.5">
                <FormField
                  control={form.control}
                  name="loaded_cpm"
                  render={({ field }) => (
                    <FormItem className="group relative flex-1">
                      <FloatingLabel floated={Boolean(field.value)}>Loaded CPM</FloatingLabel>
                      <FormControl>
                        <Input
                          {...field}
                          inputMode="decimal"
                          onChange={filterDecimal(field.onChange)}
                          disabled={readOnly}
                          className={cn(fieldClass, field.value && floatingFieldFloatedPadding)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="empty_cpm"
                  render={({ field }) => (
                    <FormItem className="group relative flex-1">
                      <FloatingLabel floated={Boolean(field.value)}>Empty CPM</FloatingLabel>
                      <FormControl>
                        <Input
                          {...field}
                          inputMode="decimal"
                          onChange={filterDecimal(field.onChange)}
                          disabled={readOnly}
                          className={cn(fieldClass, field.value && floatingFieldFloatedPadding)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            )}

            <div className="flex gap-1.5">
              <FormField
                control={form.control}
                name="contract_start_date"
                render={({ field }) => (
                  <FormItem className="group relative flex-1">
                    <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false}>
                      Contract start date
                    </FloatingLabel>
                    <FormControl>
                      <DateField
                        value={field.value}
                        onChange={field.onChange}
                        disabled={readOnly}
                        placeholder=""
                        iconPosition="end"
                        className={cn(selectClass, field.value && floatingFieldFloatedPadding)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="contract_end_date"
                render={({ field }) => (
                  <FormItem className="group relative flex-1">
                    <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false}>
                      Contract end date
                    </FloatingLabel>
                    <FormControl>
                      <DateField
                        value={field.value}
                        onChange={field.onChange}
                        // A contract can't end before it starts — the calendar
                        // greys those days out rather than failing on submit.
                        min={form.watch("contract_start_date") || undefined}
                        disabled={readOnly}
                        placeholder=""
                        iconPosition="end"
                        className={cn(selectClass, field.value && floatingFieldFloatedPadding)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-3">
              <span className="text-base leading-5 font-semibold text-label">
                Assignment (Optional)
              </span>
              <span className="h-px flex-1 bg-line" aria-hidden />
            </div>

            <div className="flex flex-col gap-1.5">
              <FormField
                control={form.control}
                name="current_truck_uuid"
                render={({ field }) => (
                  <FormItem className="group relative">
                    <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false}>
                      Truck
                    </FloatingLabel>
                    <FormControl>
                      <EntitySelect
                        entityType="truck"
                        value={field.value || null}
                        onChange={(uuid) => field.onChange(uuid ?? "")}
                        allowNone
                        // A held unit stays pickable — submit confirms the takeover.
                        params={{ allowUnavailable: true, companyUuid }}
                        disabled={!companyUuid}
                        // The assignment lives on the driver, not the contract — it stays
                        // editable after the contract has been signed off.

                        placeholder=""
                        className={cn(selectClass, field.value && floatingFieldFloatedPadding)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="current_trailer_uuid"
                render={({ field }) => (
                  <FormItem className="group relative">
                    <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false}>
                      Trailer
                    </FloatingLabel>
                    <FormControl>
                      <EntitySelect
                        entityType="trailer"
                        value={field.value || null}
                        onChange={(uuid) => field.onChange(uuid ?? "")}
                        allowNone
                        params={{ allowUnavailable: true, companyUuid }}
                        disabled={!companyUuid}
                        // The assignment lives on the driver, not the contract — it stays
                        // editable after the contract has been signed off.

                        placeholder=""
                        className={cn(selectClass, field.value && floatingFieldFloatedPadding)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {/* A person or a team; the assignment lives on the driver, not the
                  contract, so it stays editable after sign-off. */}
              <EditManagerField
                control={form.control}
                dispatcherName="current_dispatcher_uuid"
                teamName="managing_team_uuid"
                label="Dispatcher"
                companyUuids={companyUuid ? [companyUuid] : null}
              />
            </div>
          </div>
        </form>
      </Form>

      <DriverChargesSection driverUuid={driverUuid} />
    </div>
  );
}
