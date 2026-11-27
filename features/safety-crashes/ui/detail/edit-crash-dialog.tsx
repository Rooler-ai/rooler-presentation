"use client";

import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { CrashDetail } from "@/shared/api/generated/models";
import { getApiErrorMessage, httpStatusOf } from "@/shared/lib";
import {
  EditDateField,
  EditEntityField,
  EditSelectField,
  EditSwitchField,
  EditTextareaField,
  EditTextField,
  EditTimeField,
  FormModal,
  FormModalFooter,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useUpdateCrashMutation } from "../../hooks/use-crash-mutations";
import {
  crashEditValues,
  crashTypeOptions,
  crashUpdateErrorFields,
  editCrashFormSchema,
  lockedEditFields,
  toCrashUpdate,
  type EditCrashFormValues,
} from "../../lib/edit-crash-form";
import { TOW_AWAY_OPTIONS, browserTimeZone, digitsOnly } from "../../lib/report-crash-form";

const FORM_ID = "edit-crash-form";

/**
 * Edit the crash (plan D8; the header's Edit and Crash info's pencil): one
 * 440px form modal over `CrashUpdate`, laid out as Report a crash — the
 * drivers, units and the load included. Only changed fields are sent. On a crash
 * FMCSA published, the fields it owns (`locked_fields`) are disabled and the
 * note says so; the server's 422 shows in the form, on the fields it names.
 * The crash type offers the types for the crash's date (`crash_types`). A
 * press outside keeps it open; while a save runs it can't close.
 */
export function EditCrashDialog({
  crash,
  open,
  onOpenChange,
}: {
  crash: CrashDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const update = useUpdateCrashMutation(crash.uuid);
  const pending = update.isPending;

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title="Edit the crash"
      size="sm"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={FORM_ID}
          onCancel={() => onOpenChange(false)}
          isPending={pending}
        />
      }
    >
      <EditCrashFields crash={crash} update={update} onDone={() => onOpenChange(false)} />
    </FormModal>
  );
}

/** The modal's body; mounted only while it is open, so each opening starts from the crash. */
function EditCrashFields({
  crash,
  update,
  onDone,
}: {
  crash: CrashDetail;
  update: ReturnType<typeof useUpdateCrashMutation>;
  onDone: () => void;
}) {
  const before = useMemo(() => crashEditValues(crash), [crash]);
  const timezone = crash.timezone ?? browserTimeZone();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<EditCrashFormValues>({
    resolver: zodResolver(editCrashFormSchema),
    defaultValues: before,
  });
  const pending = update.isPending;
  const locked = useMemo(() => lockedEditFields(crash.locked_fields), [crash.locked_fields]);
  const typeOptions = useMemo(() => crashTypeOptions(crash), [crash]);
  const off = (field: keyof EditCrashFormValues) => pending || locked.has(field);

  const onSubmit = form.handleSubmit((values) => {
    setFormError(null);
    const body = toCrashUpdate(values, before, timezone);
    if (Object.keys(body).length === 0) {
      onDone();
      return;
    }
    update.mutate(body, {
      onSuccess: () => {
        showSuccessToast("Crash updated");
        onDone();
      },
      onError: (error) => {
        if (httpStatusOf(error) === 422) {
          const message = getApiErrorMessage(error, "Check the crash details.");
          const fields = crashUpdateErrorFields(message);
          // A crash type off the date's list: the sentence goes under the select.
          if (fields.length === 1 && fields[0] === "crash_type") {
            form.setError("crash_type", { type: "server", message });
            return;
          }
          setFormError(message);
          for (const field of fields) {
            form.setError(field, { type: "server", message: "FMCSA owns this field." });
          }
          return;
        }
        showApiErrorToast(error, "Couldn't update the crash.");
      },
    });
  });

  return (
    <Form {...form}>
      <form
        id={FORM_ID}
        onSubmit={(event) => {
          event.preventDefault();
          void onSubmit();
        }}
        className="flex flex-col gap-3"
      >
        {locked.size > 0 ? (
          <p className="text-sm/5 font-medium text-label-secondary">
            FMCSA published this crash: the fields it owns can’t be changed here. If FMCSA’s record
            is wrong, ask for a correction through DataQs.
          </p>
        ) : null}

        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-2 gap-2">
            <EditDateField
              control={form.control}
              name="occurred_date"
              label="When it happened"
              disabled={off("occurred_date")}
            />
            <EditTimeField
              control={form.control}
              name="occurred_time"
              label="Time"
              disabled={off("occurred_time")}
            />
          </div>
          <EditTextField
            control={form.control}
            name="location_text"
            label="Nearest city and state"
            placeholder="For example Shreveport, LA"
            disabled={off("location_text")}
          />
          <EditEntityField
            control={form.control}
            name="driver_uuid"
            label="Driver"
            entityType="driver"
            disabled={off("driver_uuid")}
          />
          <EditEntityField
            control={form.control}
            name="truck_uuid"
            label="Truck"
            entityType="truck"
            params={{ allowUnavailable: true }}
            disabled={off("truck_uuid")}
          />
          <EditEntityField
            control={form.control}
            name="trailer_uuid"
            label="Trailer"
            entityType="trailer"
            params={{ allowUnavailable: true }}
            disabled={off("trailer_uuid")}
          />
          <EditEntityField
            control={form.control}
            name="second_driver_uuid"
            label="Second driver"
            entityType="driver"
            disabled={off("second_driver_uuid")}
          />
          {/* The load the truck was on (BAC-490); another company's load is the server's 422. */}
          <EditEntityField
            control={form.control}
            name="load_uuid"
            label="Load"
            entityType="load"
            disabled={off("load_uuid")}
          />
          <div className="grid grid-cols-2 gap-2">
            <EditTextField
              control={form.control}
              name="fatalities"
              label="People killed"
              inputMode="numeric"
              sanitize={digitsOnly}
              disabled={off("fatalities")}
            />
            <EditTextField
              control={form.control}
              name="injuries"
              label="People treated away from the scene"
              inputMode="numeric"
              sanitize={digitsOnly}
              disabled={off("injuries")}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <EditSelectField
              control={form.control}
              name="tow_away"
              label="Any vehicle towed away"
              options={TOW_AWAY_OPTIONS}
              disabled={off("tow_away")}
            />
            <EditTextField
              control={form.control}
              name="vehicles_involved"
              label="Vehicles involved"
              inputMode="numeric"
              sanitize={digitsOnly}
              disabled={off("vehicles_involved")}
            />
          </div>
          <EditSwitchField
            control={form.control}
            name="hazmat_released"
            label="Hazmat released"
            disabled={off("hazmat_released")}
          />
          <EditSwitchField
            control={form.control}
            name="in_work_zone"
            label="In a work zone"
            disabled={off("in_work_zone")}
          />
          <div className="grid grid-cols-2 gap-2">
            <EditTextField
              control={form.control}
              name="police_report_number"
              label="Police report number"
              disabled={off("police_report_number")}
            />
            <EditTextField
              control={form.control}
              name="police_agency"
              label="Reporting agency"
              disabled={off("police_agency")}
            />
          </div>
          <EditSelectField
            control={form.control}
            name="crash_type"
            label="Crash type (FMCSA review)"
            options={typeOptions}
            disabled={off("crash_type")}
          />
          <EditTextareaField
            control={form.control}
            name="description"
            label="What happened"
            placeholder="What happened, in a few sentences"
            disabled={off("description")}
          />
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
