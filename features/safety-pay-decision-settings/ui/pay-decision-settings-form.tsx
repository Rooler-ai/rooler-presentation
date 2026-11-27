"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useId, useRef } from "react";
import { Controller, useFieldArray, useForm, type FieldPath, type Resolver } from "react-hook-form";

import type { PaySettingsRead } from "@/shared/api/generated/models";
import {
  DRIVER_NOTICE_AUTO_CLOSE_DEFAULT_DAYS,
  PAY_DECISION_DUE_DEFAULT_DAYS,
  UNSAFE_DRIVING_REVIEW_DEFAULT_COUNT,
  UNSAFE_DRIVING_REVIEW_DEFAULT_WINDOW_DAYS,
  safetyPayDecisionSettingsFormSchema,
  type SafetyPayDecisionSettingsFormValues,
} from "@/shared/schemas";
import { showApiErrorToast, showErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Switch } from "@/shared/ui/components/switch";
import { EntitySelect } from "@/shared/ui/entity-select";
import { IconTrash01 } from "@/shared/ui/icons";
import {
  FormFieldset,
  SettingRow,
  SettingsFormLock,
  SettingsNumberInput,
  SettingsPillInput,
  SettingsSaveBar,
  SettingsSection,
  decimalOnly,
} from "@/shared/ui/settings-page";

import { useSavePayDecisionSettings } from "../hooks/use-pay-decision-settings";
import { PAY_DECISION_FINANCIAL_TYPE_SLOTS } from "../model/financial-type-slots";
import {
  payDecisionFormValuesToBody,
  payDecisionSettingsToFormValues,
  readPayDecisionSettingsFieldErrors,
} from "../model/settings";

type Values = SafetyPayDecisionSettingsFormValues;

/**
 * Where a save's 422 lands. A financial-type message goes on its slot's row
 * (or the section when no slot is named); a field with no message slot of its
 * own (the minimum-wage switch) goes on its section; anything else unnamed
 * lands on the form. Nothing a save returns is dropped.
 */
const errorPathFor = (
  field: keyof Values | null,
  slot: string | undefined,
): FieldPath<Values> | "root.server" => {
  if (field === "financialTypes" && slot) return `financialTypes.${slot}`;
  return field ?? "root.server";
};

/**
 * "Pay decisions" (handoff safety 12 §2): when a decision is overdue, the
 * driver-notice auto-close, the minimum-wage warning and its wage table, the
 * unsafe driving review, and which financial type each kind of decision
 * writes with. One form, Save sends only what changed. Read-only without
 * `pay_rule:manage` (no Save bar then). The Save bar must be the page
 * column's last child.
 */
export function PayDecisionSettingsForm({
  settings,
  canEdit,
}: {
  settings: PaySettingsRead;
  canEdit: boolean;
}) {
  const formId = useId();
  const save = useSavePayDecisionSettings();
  const form = useForm<Values>({
    resolver: zodResolver(safetyPayDecisionSettingsFormSchema) as unknown as Resolver<Values>,
    defaultValues: payDecisionSettingsToFormValues(settings),
    mode: "onTouched",
  });
  const { isDirty, errors } = form.formState;
  // `financialTypes` is a record, so its error type also reads `message` as a slot key.
  const financialTypesMessage =
    typeof errors.financialTypes?.message === "string" ? errors.financialTypes.message : undefined;
  const wageRows = useFieldArray({ control: form.control, name: "minimumWageByState" });

  const loaded = useRef(settings);
  useEffect(() => {
    if (settings === loaded.current || isDirty) return;
    loaded.current = settings;
    form.reset(payDecisionSettingsToFormValues(settings));
  }, [settings, isDirty, form]);

  const locked = !canEdit || save.isPending;

  const onSubmit = form.handleSubmit(
    async (values) => {
      const body = payDecisionFormValuesToBody(values, loaded.current);
      if (Object.keys(body).length === 0) {
        form.reset(values);
        return;
      }
      try {
        const read = await save.mutateAsync(body);
        loaded.current = read;
        form.reset(payDecisionSettingsToFormValues(read));
        showSuccessToast("Pay decision settings saved.");
      } catch (error) {
        const fieldErrors = readPayDecisionSettingsFieldErrors(error);
        if (fieldErrors && fieldErrors.length > 0) {
          fieldErrors.forEach(({ field, slot, message }, index) =>
            form.setError(
              errorPathFor(field, slot),
              { type: "server", message },
              { shouldFocus: index === 0 },
            ),
          );
          // The messages sit on their sections, which may be scrolled out of view.
          showErrorToast("Couldn't save — check the highlighted settings.");
          return;
        }
        showApiErrorToast(error, "Couldn't save the pay decision settings.");
      }
    },
    () => showErrorToast("Fix the highlighted fields before saving."),
  );

  return (
    <SettingsFormLock locked={locked}>
      <form id={formId} onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
        {errors.root?.server?.message ? (
          <p role="alert" className="text-sm text-accent-red">
            {errors.root.server.message}
          </p>
        ) : null}

        <SettingsSection
          id="pay-decisions-due"
          title="Pay decisions"
          description="How long safety has to decide a proposed inspection bonus or charge, and when an unacknowledged result counts as read."
          action={
            settings.is_default ? (
              <span className="text-xs text-label-tertiary">Using Rooler&apos;s defaults</span>
            ) : null
          }
        >
          <FormFieldset>
            <SettingRow
              label="Days to decide"
              description={`A decision still waiting this long after it's proposed is overdue (Rooler's default is ${PAY_DECISION_DUE_DEFAULT_DAYS}).`}
              htmlFor={`${formId}-due-days`}
              error={errors.payDecisionDueDays?.message}
              control={
                <Controller
                  control={form.control}
                  name="payDecisionDueDays"
                  render={({ field, fieldState }) => (
                    <SettingsNumberInput
                      id={`${formId}-due-days`}
                      ref={field.ref}
                      name={field.name}
                      value={field.value}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      suffix="days"
                      invalid={Boolean(fieldState.error)}
                      disabled={locked}
                    />
                  )}
                />
              }
            />
            <SettingRow
              label="Driver notice auto-close"
              description={`An inspection result the driver hasn't acknowledged counts as read this many days after delivery (Rooler's default is ${DRIVER_NOTICE_AUTO_CLOSE_DEFAULT_DAYS}).`}
              htmlFor={`${formId}-notice-days`}
              error={errors.driverNoticeAutoCloseDays?.message}
              control={
                <Controller
                  control={form.control}
                  name="driverNoticeAutoCloseDays"
                  render={({ field, fieldState }) => (
                    <SettingsNumberInput
                      id={`${formId}-notice-days`}
                      ref={field.ref}
                      name={field.name}
                      value={field.value}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      suffix="days"
                      invalid={Boolean(fieldState.error)}
                      disabled={locked}
                    />
                  )}
                />
              }
            />
          </FormFieldset>
        </SettingsSection>

        <SettingsSection
          id="pay-decisions-unsafe-driving"
          title="Unsafe driving review"
          description="When a driver reaches this many Unsafe Driving inspection violations within the window, Rooler opens one review task for the safety manager. It never warns, charges or separates a driver on its own."
        >
          <FormFieldset>
            <SettingRow
              label="Violations"
              description={`Rooler's default is ${UNSAFE_DRIVING_REVIEW_DEFAULT_COUNT}.`}
              htmlFor={`${formId}-review-count`}
              error={errors.unsafeDrivingReviewCount?.message}
              control={
                <Controller
                  control={form.control}
                  name="unsafeDrivingReviewCount"
                  render={({ field, fieldState }) => (
                    <SettingsNumberInput
                      id={`${formId}-review-count`}
                      ref={field.ref}
                      name={field.name}
                      value={field.value}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      invalid={Boolean(fieldState.error)}
                      disabled={locked}
                    />
                  )}
                />
              }
            />
            <SettingRow
              label="Within"
              description={`Rooler's default is ${UNSAFE_DRIVING_REVIEW_DEFAULT_WINDOW_DAYS} days.`}
              htmlFor={`${formId}-review-window`}
              error={errors.unsafeDrivingReviewWindowDays?.message}
              control={
                <Controller
                  control={form.control}
                  name="unsafeDrivingReviewWindowDays"
                  render={({ field, fieldState }) => (
                    <SettingsNumberInput
                      id={`${formId}-review-window`}
                      ref={field.ref}
                      name={field.name}
                      value={field.value}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      suffix="days"
                      invalid={Boolean(fieldState.error)}
                      disabled={locked}
                    />
                  )}
                />
              }
            />
          </FormFieldset>
        </SettingsSection>

        <SettingsSection
          id="pay-decisions-minimum-wage"
          title="Minimum wage"
          description="Warn when a charge to a company driver could take a week below minimum wage; the approver gives a reason to go past it."
          action={
            <Controller
              control={form.control}
              name="minimumWageCheck"
              render={({ field }) => (
                <Switch
                  aria-label="Check minimum wage on approval"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  disabled={locked}
                />
              )}
            />
          }
        >
          <FormFieldset>
            {errors.minimumWageCheck?.message ? (
              <p role="alert" className="px-4 py-2 text-xs text-accent-red">
                {errors.minimumWageCheck.message}
              </p>
            ) : null}
            <SettingRow
              label="Federal rate"
              htmlFor={`${formId}-federal-rate`}
              error={errors.minimumWageFederal?.message}
              control={
                <Controller
                  control={form.control}
                  name="minimumWageFederal"
                  render={({ field, fieldState }) => (
                    <SettingsPillInput
                      id={`${formId}-federal-rate`}
                      value={field.value}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      sanitize={decimalOnly}
                      prefix="$"
                      suffix="/hr"
                      invalid={Boolean(fieldState.error)}
                      disabled={locked}
                    />
                  )}
                />
              }
            />
            <SettingRow
              label="State rates"
              description="The higher of the state and federal wage applies."
              error={errors.minimumWageByState?.message ?? errors.minimumWageByState?.root?.message}
            >
              <ul className="flex flex-col gap-2">
                {wageRows.fields.map((row, index) => {
                  const rowErrors = errors.minimumWageByState?.[index];
                  const rowMessage = rowErrors?.state?.message ?? rowErrors?.rate?.message;
                  return (
                    <li key={row.id} className="flex flex-col gap-1">
                      <div className="flex items-center gap-2">
                        <Controller
                          control={form.control}
                          name={`minimumWageByState.${index}.state`}
                          render={({ field, fieldState }) => (
                            <input
                              aria-label={`State ${index + 1}`}
                              value={field.value}
                              onChange={(event) => field.onChange(event.target.value.toUpperCase())}
                              onBlur={field.onBlur}
                              disabled={locked}
                              maxLength={2}
                              placeholder="IL"
                              aria-invalid={Boolean(fieldState.error) || undefined}
                              className="h-8 w-14 rounded-[10px] border border-line bg-surface px-2 text-center text-sm font-medium text-label uppercase outline-none disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-accent-red"
                            />
                          )}
                        />
                        <Controller
                          control={form.control}
                          name={`minimumWageByState.${index}.rate`}
                          render={({ field, fieldState }) => (
                            <SettingsPillInput
                              aria-label={`Rate for row ${index + 1}`}
                              value={field.value}
                              onChange={field.onChange}
                              onBlur={field.onBlur}
                              sanitize={decimalOnly}
                              prefix="$"
                              suffix="/hr"
                              invalid={Boolean(fieldState.error)}
                              disabled={locked}
                            />
                          )}
                        />
                        {!locked ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8"
                            aria-label={`Remove row ${index + 1}`}
                            onClick={() => wageRows.remove(index)}
                          >
                            <IconTrash01 className="size-4" />
                          </Button>
                        ) : null}
                      </div>
                      {rowMessage ? <p className="text-xs text-accent-red">{rowMessage}</p> : null}
                    </li>
                  );
                })}
              </ul>
              {!locked ? (
                <Button
                  type="button"
                  variant="outline"
                  className="mt-2 h-8 w-fit px-3"
                  onClick={() => wageRows.append({ state: "", rate: "" })}
                >
                  Add state
                </Button>
              ) : null}
            </SettingRow>
            <SettingRow
              label="On-duty hours"
              description="Where the week's on-duty hours come from, to check the real wage."
              control={
                <span className="text-sm text-label-secondary">
                  {settings.minimum_wage_hours_source === "none"
                    ? "Not available yet"
                    : settings.minimum_wage_hours_source}
                </span>
              }
            >
              {settings.minimum_wage_hours_source === "none" ? (
                <p className="text-xs text-label-tertiary">
                  Rooler doesn&apos;t have ELD duty-status lines yet, so every company-driver
                  approval records &quot;not checked&quot; with that explanation. Nothing blocks.
                </p>
              ) : null}
            </SettingRow>
          </FormFieldset>
        </SettingsSection>

        <SettingsSection
          id="pay-decisions-financial-types"
          title="Financial types"
          description="The financial type each kind of decision writes with. Left as Rooler's default, it's created for the company the first time it's needed; renaming it keeps working."
        >
          <FormFieldset>
            {financialTypesMessage ? (
              <p role="alert" className="px-4 py-2 text-xs text-accent-red">
                {financialTypesMessage}
              </p>
            ) : null}
            {PAY_DECISION_FINANCIAL_TYPE_SLOTS.map(({ slot, label, category, defaultName }) => {
              const current = settings.financial_types?.[slot];
              return (
                <SettingRow
                  key={slot}
                  label={label}
                  error={errors.financialTypes?.[slot]?.message}
                  description={
                    current ? `Currently "${current.name}".` : `Rooler's default — ${defaultName}.`
                  }
                  control={
                    <Controller
                      control={form.control}
                      name={`financialTypes.${slot}`}
                      render={({ field }) => (
                        <EntitySelect
                          entityType="financial_type"
                          value={field.value}
                          onChange={(next) => {
                            field.onChange(next);
                            // A server message about the slots is stale once one changes.
                            form.clearErrors("financialTypes");
                          }}
                          params={{ category }}
                          allowNone
                          placeholder={`Rooler's default — ${defaultName}`}
                          disabled={locked}
                          className="w-64"
                        />
                      )}
                    />
                  }
                />
              );
            })}
          </FormFieldset>
        </SettingsSection>
      </form>
      {canEdit ? (
        <SettingsSaveBar
          formId={formId}
          isDirty={isDirty}
          isSaving={save.isPending}
          onDiscard={() => {
            form.reset();
            form.clearErrors();
          }}
        />
      ) : null}
    </SettingsFormLock>
  );
}
