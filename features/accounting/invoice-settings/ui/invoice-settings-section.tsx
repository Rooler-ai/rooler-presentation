"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Controller, useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { InvoiceSettingsRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  EditTextareaField,
  ReportingBoundary,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Spinner } from "@/shared/ui/components/spinner";
import { Switch } from "@/shared/ui/components/switch";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import {
  digitsOnly,
  FormFieldset,
  SettingRow,
  SettingsFormLock,
  SettingsPillInput,
  SettingsSection,
} from "@/shared/ui/settings-page";

import { useInvoiceSettingsQuery } from "../hooks/use-invoice-settings-query";
import { useSaveInvoiceSettingsMutation } from "../hooks/use-invoice-settings-mutations";

import {
  invoiceSettingsFormSchema,
  invoiceSettingsFormValuesToUpsert,
  invoiceSettingsToFormValues,
  REQUIRED_DOC_SLUGS,
  type InvoiceSettingsFormValues,
  type RequiredDocSlug,
} from "../lib/invoice-settings-form.schema";

type Values = InvoiceSettingsFormValues;

const requiredDocLabel: Record<RequiredDocSlug, string> = {
  rate_confirmation: "Rate confirmation",
  pod: "Proof of delivery (POD)",
  bol: "Bill of lading (BOL)",
  invoice: "Invoice",
};

const SECTION_ID = "accounting-invoice-settings";
const TITLE = "Invoice settings";
const DESCRIPTION = "Company-level defaults used when generating invoices.";

function InvoiceSettingsFrame({ action, children }: { action?: ReactNode; children: ReactNode }) {
  return (
    <SettingsSection id={SECTION_ID} title={TITLE} description={DESCRIPTION} action={action}>
      {children}
    </SettingsSection>
  );
}

function InvoiceSettingsForm({ settings }: { settings: InvoiceSettingsRead }) {
  const formId = useId();
  const canUpdate = useCan(PERMISSIONS.INVOICE_SETTINGS_UPDATE);
  const saveMutation = useSaveInvoiceSettingsMutation();
  const isSaving = saveMutation.isPending;

  const form = useForm<Values>({
    resolver: zodResolver(invoiceSettingsFormSchema) as unknown as Resolver<Values>,
    defaultValues: invoiceSettingsToFormValues(settings),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });
  const { isDirty } = form.formState;

  // A background refetch re-seeds a clean form only — unsaved edits are never wiped.
  const loaded = useRef(settings);
  useEffect(() => {
    if (settings === loaded.current || isDirty) return;
    loaded.current = settings;
    form.reset(invoiceSettingsToFormValues(settings));
  }, [settings, isDirty, form]);

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      const updated = await saveMutation.mutateAsync(invoiceSettingsFormValuesToUpsert(values));
      loaded.current = updated;
      form.reset(invoiceSettingsToFormValues(updated));
      showSuccessToast("Invoice settings saved.");
    } catch (error: unknown) {
      showApiErrorToast(error, "Could not save invoice settings");
    }
  });

  const actions = canUpdate ? (
    <>
      <Button
        type="button"
        variant="outline"
        className="h-9 px-4"
        disabled={!isDirty || isSaving}
        aria-label="Discard invoice settings changes"
        onClick={() => form.reset(invoiceSettingsToFormValues(loaded.current))}
      >
        Discard
      </Button>
      <Button
        type="submit"
        form={formId}
        className="h-9 rounded-[10px] px-4"
        disabled={!isDirty || isSaving}
        aria-label="Save invoice settings"
      >
        {isSaving ? <Spinner className="size-4" aria-hidden /> : null}
        Save
      </Button>
    </>
  ) : null;

  return (
    <InvoiceSettingsFrame action={actions}>
      <SettingsFormLock locked={!canUpdate || isSaving}>
        <Form {...form}>
          <form id={formId} onSubmit={handleSubmit} noValidate>
            <FormFieldset>
              <Controller
                control={form.control}
                name="payment_type"
                render={({ field, fieldState }) => (
                  <SettingRow
                    label="Payment type"
                    description="How this company's invoices are paid."
                    error={fieldState.error?.message}
                    control={
                      <Select key={field.value} value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger
                          ref={field.ref}
                          className="h-8 w-44"
                          aria-label="Payment type"
                        >
                          <SelectValue placeholder="—" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="unset" disabled className="hidden">
                            —
                          </SelectItem>
                          <SelectItem value="factoring">Factoring</SelectItem>
                          <SelectItem value="direct_billing">Direct billing</SelectItem>
                        </SelectContent>
                      </Select>
                    }
                  />
                )}
              />
              <Controller
                control={form.control}
                name="terms"
                render={({ field, fieldState }) => (
                  <SettingRow
                    label="Terms"
                    description="Days the customer has to pay an invoice."
                    error={fieldState.error?.message}
                    control={
                      <SettingsPillInput
                        ref={field.ref}
                        name={field.name}
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        sanitize={digitsOnly}
                        inputMode="numeric"
                        suffix="days"
                        placeholder="30"
                        invalid={Boolean(fieldState.error)}
                        aria-label="Invoice terms in days"
                      />
                    }
                  />
                )}
              />
              <Controller
                control={form.control}
                name="required_docs"
                render={({ field, fieldState }) => {
                  const valueSet = new Set<RequiredDocSlug>(field.value);
                  const handleToggle = (slug: RequiredDocSlug, next: boolean) => {
                    const copy = new Set(valueSet);
                    if (next) copy.add(slug);
                    else copy.delete(slug);
                    field.onChange(Array.from(copy));
                  };
                  return (
                    <SettingRow
                      label="Document slugs for invoicing"
                      description="Required docs included in the invoicing checklist."
                      error={fieldState.error?.message}
                    >
                      <div className="flex flex-col divide-y divide-line rounded-xl border border-line">
                        {REQUIRED_DOC_SLUGS.map((slug) => {
                          const id = `${formId}-doc-${slug}`;
                          return (
                            <SettingRow
                              key={slug}
                              label={requiredDocLabel[slug]}
                              htmlFor={id}
                              control={
                                <Switch
                                  id={id}
                                  size="lg"
                                  checked={valueSet.has(slug)}
                                  onCheckedChange={(next) => handleToggle(slug, Boolean(next))}
                                />
                              }
                            />
                          );
                        })}
                      </div>
                    </SettingRow>
                  );
                }}
              />
              <SettingRow label="Terms statement" description="Optional text shown on invoice.">
                <EditTextareaField
                  control={form.control}
                  name="terms_statement"
                  label="Terms statement"
                />
              </SettingRow>
            </FormFieldset>
          </form>
        </Form>
      </SettingsFormLock>
    </InvoiceSettingsFrame>
  );
}

function InvoiceSettingsContent() {
  const settingsQuery = useInvoiceSettingsQuery();

  // Only ever seed the form from a record the server actually returned. The `PUT` is a
  // partial upsert over whatever the form holds, so rendering all-defaults after a failed
  // GET would turn the next Save into a wipe of the company's real settings. Data first:
  // a failed background refetch keeps the data, and must not unmount a dirty form.
  if (settingsQuery.data) return <InvoiceSettingsForm settings={settingsQuery.data} />;

  return (
    <InvoiceSettingsFrame>
      {settingsQuery.isError ? (
        <div className="p-3">
          <CompactErrorFallback
            message="Couldn't load the invoice settings."
            onRetry={() => void settingsQuery.refetch()}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-2 p-3" aria-busy>
          <Skeleton className="h-9 rounded-xl" />
          <Skeleton className="h-9 rounded-xl" />
          <Skeleton className="h-40 rounded-xl" />
        </div>
      )}
    </InvoiceSettingsFrame>
  );
}

/**
 * Administration › Accounting › Invoice settings — the company's single
 * invoice-settings record as one `SettingsSection`, saved on its own with the
 * Discard / Save pair in the section header (the Accounting page holds other
 * independently-saved sections, so there is no page-wide save bar). Read-only
 * without `invoice_settings:update`.
 */
export const InvoiceSettingsSection = () => (
  <ReportingBoundary name="accounting-invoice-settings" variant="compact">
    <InvoiceSettingsContent />
  </ReportingBoundary>
);
