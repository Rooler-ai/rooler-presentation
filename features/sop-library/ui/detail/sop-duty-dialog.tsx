"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import type { SopDetail, SopDuty } from "@/entities/sop";
import { getApiErrorMessage, httpStatusOf } from "@/shared/lib";
import {
  EditSelectField,
  EditTextField,
  EditTextareaField,
  FormModal,
  FormModalFooter,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useSetSopDutiesMutation } from "../../hooks";
import {
  SOP_DUTY_CADENCES,
  SOP_DUTY_CADENCE_LABELS,
  SOP_DUTY_DAY_MAX,
  SOP_DUTY_DUE_DAYS_MAX,
  SOP_DUTY_MONTHS,
  SOP_DUTY_SCOPES,
  SOP_DUTY_SCOPE_LABELS,
  SOP_DUTY_WEEKDAYS,
  sopDutiesWithRow,
  sopDutyFormSchema,
  sopDutyFormToWrite,
  sopDutyTakesDayOfMonth,
  sopDutyTakesWeekday,
  sopDutyToForm,
  type SopDutyFormValues,
} from "../../model";

const FORM_ID = "sop-duty-form";

const CADENCE_OPTIONS = SOP_DUTY_CADENCES.map((value) => ({
  value,
  label: SOP_DUTY_CADENCE_LABELS[value],
}));
const WEEKDAY_OPTIONS = SOP_DUTY_WEEKDAYS.map((label, index) => ({ value: String(index), label }));
const DAY_OPTIONS = Array.from({ length: SOP_DUTY_DAY_MAX }, (_, index) => ({
  value: String(index + 1),
  label: String(index + 1),
}));
const MONTH_OPTIONS = SOP_DUTY_MONTHS.map((label, index) => ({ value: String(index + 1), label }));
const QUARTER_MONTH_OPTIONS = [
  { value: "1", label: "1st month of the quarter" },
  { value: "2", label: "2nd month of the quarter" },
  { value: "3", label: "3rd month of the quarter" },
];
const SCOPE_OPTIONS = SOP_DUTY_SCOPES.map((value) => ({
  value,
  label: SOP_DUTY_SCOPE_LABELS[value],
}));

const digitsOnly = (raw: string) => raw.replace(/\D/g, "").slice(0, 3);

/**
 * Add a duty, or edit one (`index` into `duties`): title, description, the
 * cadence and the schedule fields it takes, the days to do it, one task per
 * company or one for the organization. Saving sends the SOP's whole list
 * (`PUT …/duties`, the other rows unchanged with their `uuid`); a 422 (a
 * schedule field) or 409 (the SOP was retired) shows here as sent. Mount it
 * only while open.
 */
export function SopDutyDialog({
  sop,
  duties,
  index,
  open,
  onOpenChange,
}: {
  sop: SopDetail;
  duties: readonly SopDuty[];
  /** The duty being edited; `null` adds one at the end. */
  index: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const editing = index === null ? null : (duties[index] ?? null);
  const save = useSetSopDutiesMutation();
  const pending = save.isPending;
  const [formError, setFormError] = useState<string | null>(null);

  const form = useForm<SopDutyFormValues>({
    resolver: zodResolver(sopDutyFormSchema),
    defaultValues: sopDutyToForm(editing),
  });
  const cadence = useWatch({ control: form.control, name: "cadence" });
  // Yearly → quarterly: a month past March isn't a month of the quarter.
  useEffect(() => {
    if (cadence === "quarterly" && Number(form.getValues("month")) > 3) {
      form.setValue("month", "1");
    }
  }, [cadence, form]);

  const onSubmit = form.handleSubmit((values) => {
    setFormError(null);
    const row = sopDutyFormToWrite(values, editing?.uuid);
    save.mutate(
      { sopUuid: sop.uuid, duties: sopDutiesWithRow(duties, row, editing ? index : null) },
      {
        onSuccess: () => {
          showSuccessToast(editing ? "Duty saved." : "Duty added.");
          onOpenChange(false);
        },
        onError: (error) => {
          const status = httpStatusOf(error);
          if (status === 403 || status === 409 || status === 422) {
            setFormError(getApiErrorMessage(error, "Couldn't save the duty."));
            return;
          }
          showApiErrorToast(error, "Couldn't save the duty.");
        },
      },
    );
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title={editing ? "Edit duty" : "Add duty"}
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={FORM_ID}
          onCancel={() => onOpenChange(false)}
          submitLabel={editing ? "Save" : "Add"}
          isPending={pending}
        />
      }
    >
      <Form {...form}>
        <form
          id={FORM_ID}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void onSubmit();
          }}
          className="flex flex-col gap-3"
        >
          <EditTextField
            control={form.control}
            name="title"
            label="Title"
            placeholder="Review unassigned driving"
            required
            disabled={pending}
          />
          <EditTextareaField
            control={form.control}
            name="description"
            label="Description"
            placeholder="Added to the task's description"
            disabled={pending}
          />
          <EditSelectField
            control={form.control}
            name="cadence"
            label="Repeats"
            options={CADENCE_OPTIONS}
            required
            disabled={pending}
          />
          {sopDutyTakesWeekday(cadence) ? (
            <EditSelectField
              control={form.control}
              name="weekday"
              label="Day of the week"
              options={WEEKDAY_OPTIONS}
              required
              disabled={pending}
            />
          ) : null}
          {cadence === "quarterly" || cadence === "yearly" ? (
            <EditSelectField
              key={cadence}
              control={form.control}
              name="month"
              label={cadence === "quarterly" ? "Month of the quarter" : "Month"}
              options={cadence === "quarterly" ? QUARTER_MONTH_OPTIONS : MONTH_OPTIONS}
              required
              disabled={pending}
            />
          ) : null}
          {sopDutyTakesDayOfMonth(cadence) ? (
            <EditSelectField
              control={form.control}
              name="day_of_month"
              label={`Day of the month (1–${SOP_DUTY_DAY_MAX})`}
              options={DAY_OPTIONS}
              required
              disabled={pending}
            />
          ) : null}
          <EditTextField
            control={form.control}
            name="due_days"
            label={`Days to do it after it opens (0–${SOP_DUTY_DUE_DAYS_MAX}, 0 = the same day)`}
            inputMode="numeric"
            sanitize={digitsOnly}
            required
            disabled={pending}
          />
          <EditSelectField
            control={form.control}
            name="scope"
            label="Tasks"
            options={SCOPE_OPTIONS}
            required
            disabled={pending}
          />
          {formError ? (
            <p role="alert" className="text-sm text-accent-red">
              {formError}
            </p>
          ) : null}
        </form>
      </Form>
    </FormModal>
  );
}
