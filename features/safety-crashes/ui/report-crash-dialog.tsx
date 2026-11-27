"use client";

import { useEffect, useRef, useState } from "react";
import { useForm, useWatch, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { CrashSaved } from "@/shared/api/generated/models";
import { getApiErrorMessage, httpStatusOf } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import {
  CompanyField,
  EditDateField,
  EditEntityField,
  EditSelectField,
  EditSwitchField,
  EditTextareaField,
  EditTextField,
  EditTimeField,
  FormModal,
  FormModalFooter,
  setCompanyChoiceError,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { useSingleCompanyId, withCompanyUuid } from "@/shared/tenancy";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";

import { useReportCrashMutation } from "../hooks/use-crash-mutations";
import { useCrashTestRequirementQuery } from "../hooks/use-crash-queries";
import { useFillUnitsFromDriver } from "../hooks/use-fill-units-from-driver";
import { VERDICT_TONE_CLASSES } from "../lib/crash-format";
import {
  DRIVER_CITED_OPTIONS,
  REPORT_CRASH_FORM_DEFAULTS,
  TOW_AWAY_OPTIONS,
  digitsOnly,
  isRecordableAnswer,
  reportCrashErrorField,
  reportCrashFormSchema,
  reportCrashMaxDate,
  reportSaveLabel,
  toCrashCreate,
  toTestRequirementRequest,
  type ReportCrashFormValues,
} from "../lib/report-crash-form";
import { CrashTimeZoneRow } from "./crash-time-zone-row";

const FORM_ID = "report-crash-form";

/**
 * "Report a crash" in the app's 440px form modal (Figma 6166:98052; the header
 * button opens it). A press outside keeps it open, so the typed-in facts
 * survive a stray click; Close, Cancel and Escape drop them. While a save runs
 * it can't close.
 */
export function ReportCrashDialog({
  open,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (saved: CrashSaved) => void;
}) {
  const report = useReportCrashMutation();
  const pending = report.isPending;
  // The submit's wording follows the server's answer, which the body asks for.
  const [saveLabel, setSaveLabel] = useState("Save");

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title="Report a crash"
      size="sm"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={FORM_ID}
          onCancel={() => onOpenChange(false)}
          submitLabel={saveLabel}
          isPending={pending}
        />
      }
    >
      <ReportCrashFields report={report} onSaveLabel={setSaveLabel} onSaved={onSaved} />
    </FormModal>
  );
}

/**
 * The modal's body (design-crashes.md §3): each change re-asks the server's
 * 382.303 answer (debounced) and colours the box by its `tone`. The required
 * facts are marked and checked at once (each error under its field, the first
 * scrolled into view); a 422 the server still sends lands on the field it
 * names, else in the alert slot. Picking the driver fills his truck and
 * trailer. Truck, trailer, second driver, load, vehicles, hazmat, work zone
 * and the story are additions to the design (G18). Mounted only while the
 * modal is open, so every opening starts blank.
 */
function ReportCrashFields({
  report,
  onSaveLabel,
  onSaved,
}: {
  report: ReturnType<typeof useReportCrashMutation>;
  onSaveLabel: (label: string) => void;
  onSaved: (saved: CrashSaved) => void;
}) {
  const [formError, setFormError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const singleCompanyId = useSingleCompanyId();

  const form = useForm<ReportCrashFormValues>({
    resolver: zodResolver(reportCrashFormSchema),
    defaultValues: REPORT_CRASH_FORM_DEFAULTS,
  });
  const values = {
    ...REPORT_CRASH_FORM_DEFAULTS,
    ...(useWatch({ control: form.control }) as Partial<ReportCrashFormValues>),
  };
  useFillUnitsFromDriver(form);
  const requirement = useCrashTestRequirementQuery(toTestRequirementRequest(values), true);
  const verdict = requirement.data;
  const tone = VERDICT_TONE_CLASSES[verdict?.tone ?? "grey"];
  const saveLabel = reportSaveLabel(values, verdict?.recordable);
  const ticketRequired = isRecordableAnswer(values);
  const maxDate = reportCrashMaxDate(values, new Date());

  useEffect(() => {
    onSaveLabel(saveLabel);
  }, [saveLabel, onSaveLabel]);

  // Any field change clears the last save error (the box re-runs on its own).
  useEffect(() => {
    const subscription = form.watch(() => setFormError(null));
    return () => subscription.unsubscribe();
  }, [form]);

  // Every error shows under its field; bring the first one into view (the
  // selects and pickers take no focus, so RHF's own focus can't do it).
  const scrollToFirstError = () => {
    requestAnimationFrame(() => {
      formRef.current
        ?.querySelector('[aria-invalid="true"]')
        ?.scrollIntoView({ block: "center", behavior: "smooth" });
    });
  };

  const onSubmit = form.handleSubmit(
    (submitted) => {
      setFormError(null);
      const body = withCompanyUuid(
        toCrashCreate(submitted),
        submitted.company_uuid,
        singleCompanyId,
      );
      report.mutate(body, {
        onSuccess: (saved) => {
          showSuccessToast(saved.toast);
          onSaved(saved);
        },
        onError: (error) => {
          // The server's "choose a company" lands on the company field.
          if (setCompanyChoiceError(error, form.setError)) return;
          if (httpStatusOf(error) === 422) {
            const message = getApiErrorMessage(error, "Check the crash details.");
            const field = reportCrashErrorField(message);
            if (field) {
              form.setError(field, { type: "server", message });
              scrollToFirstError();
            } else setFormError(message);
            return;
          }
          showApiErrorToast(error, "Couldn't save the crash.");
        },
      });
    },
    (_errors: FieldErrors<ReportCrashFormValues>) => scrollToFirstError(),
  );

  const pending = report.isPending;

  return (
    <Form {...form}>
      <form
        ref={formRef}
        id={FORM_ID}
        onSubmit={(event) => {
          event.preventDefault();
          void onSubmit();
        }}
        className="flex flex-col gap-3"
      >
        {/* The frame's 8px stack: pairs side by side, the rest full width. */}
        <div className="flex flex-col gap-2">
          {/* Not in the frame: the crash's company, asked only under several. */}
          <CompanyField variant="floating" disabled={pending} />
          <div className="grid grid-cols-2 gap-2">
            <EditDateField
              control={form.control}
              name="occurred_date"
              label="When it happened"
              max={maxDate}
              required
              disabled={pending}
            />
            <EditTimeField
              control={form.control}
              name="occurred_time"
              label="Time"
              disabled={pending}
            />
          </div>
          <EditTextField
            control={form.control}
            name="location_text"
            label="Nearest city and state"
            placeholder="For example Shreveport, LA"
            required
            disabled={pending}
          />
          <CrashTimeZoneRow
            values={values}
            onPick={(zone) => form.setValue("timezone", zone, { shouldDirty: true })}
            disabled={pending}
          />
          <EditEntityField
            control={form.control}
            name="driver_uuid"
            label="Driver"
            entityType="driver"
            params={{ showHeld: "truck" }}
            required
            disabled={pending}
          />
          <EditEntityField
            control={form.control}
            name="truck_uuid"
            label="Truck"
            entityType="truck"
            params={{ allowUnavailable: true }}
            disabled={pending}
          />
          <EditEntityField
            control={form.control}
            name="trailer_uuid"
            label="Trailer"
            entityType="trailer"
            params={{ allowUnavailable: true }}
            disabled={pending}
          />
          <EditEntityField
            control={form.control}
            name="second_driver_uuid"
            label="Second driver"
            entityType="driver"
            disabled={pending}
          />
          {/* The load the truck was on; another company's load is the server's 422. */}
          <EditEntityField
            control={form.control}
            name="load_uuid"
            label="Load"
            entityType="load"
            disabled={pending}
          />
          <div className="grid grid-cols-2 gap-2">
            <EditTextField
              control={form.control}
              name="fatalities"
              label="People killed"
              inputMode="numeric"
              sanitize={digitsOnly}
              disabled={pending}
            />
            <EditTextField
              control={form.control}
              name="injuries"
              label="People treated away from the scene"
              inputMode="numeric"
              sanitize={digitsOnly}
              disabled={pending}
            />
          </div>
          <EditTextField
            control={form.control}
            name="vehicles_involved"
            label="Vehicles involved"
            inputMode="numeric"
            sanitize={digitsOnly}
            disabled={pending}
          />
          <div className="grid grid-cols-2 gap-2">
            <EditSelectField
              control={form.control}
              name="tow_away"
              label="Any vehicle towed away"
              options={TOW_AWAY_OPTIONS}
              required
              disabled={pending}
            />
            <EditSelectField
              control={form.control}
              name="driver_cited"
              label="Was our driver ticketed"
              options={DRIVER_CITED_OPTIONS}
              required={ticketRequired}
              disabled={pending}
            />
          </div>
          {values.driver_cited === "yes" ? (
            <div className="grid grid-cols-2 gap-2">
              <EditDateField
                control={form.control}
                name="cited_date"
                label="When was the ticket issued?"
                min={values.occurred_date || undefined}
                max={maxDate}
                disabled={pending}
              />
              <EditTimeField
                control={form.control}
                name="cited_time"
                label="Time"
                disabled={pending}
              />
            </div>
          ) : null}
          <EditSwitchField
            control={form.control}
            name="hazmat_released"
            label="Hazmat released"
            disabled={pending}
          />
          <EditSwitchField
            control={form.control}
            name="in_work_zone"
            label="In a work zone"
            description="Decides whether a driver injury is reported to OSHA (29 CFR 1904.39(b)(4))."
            disabled={pending}
          />
          <EditTextField
            control={form.control}
            name="police_report_number"
            label="Police report number (optional)"
            placeholder="From the officer’s card"
            disabled={pending}
          />
          <EditTextareaField
            control={form.control}
            name="description"
            label="What happened (optional)"
            placeholder="The story while it’s fresh"
            disabled={pending}
          />
        </div>

        {/* Not in the frame, kept (the user, 2026-10-30): the live 382.303 answer. */}
        <div
          role="status"
          aria-live="polite"
          className={cn("flex flex-col gap-1.5 rounded-xl border px-3.5 py-3", tone.box)}
        >
          {verdict ? (
            <>
              <p className={cn("font-semibold", tone.title)}>{verdict.title}</p>
              {verdict.lines?.map((line) => (
                <p key={line} className="text-[13px]/5 text-label">
                  {line}
                </p>
              ))}
            </>
          ) : requirement.isError ? (
            <p className="text-[13px]/5 text-label-secondary">
              The test answer couldn’t load. Saving still checks it.
            </p>
          ) : (
            <Spinner className="size-4 text-label-secondary" />
          )}
        </div>

        {formError ? (
          <p role="alert" className="text-[13px]/5 text-accent-red">
            {formError}
          </p>
        ) : null}
      </form>
    </Form>
  );
}
