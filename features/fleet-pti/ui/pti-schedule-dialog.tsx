"use client";

import { useEffect, useRef } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  useCreatePtiScheduleMutation,
  useUpdatePtiScheduleMutation,
} from "../hooks/use-pti-schedules";
import { usePtiTemplatesQuery } from "../hooks/use-pti-templates-query";
import { WEEKDAYS } from "../model/labels";
import {
  defaultTemplateUuid,
  formToCreate,
  formToUpdate,
  ptiScheduleSchema,
  scheduleToForm,
  type PtiScheduleFormValues,
} from "../model/pti-schedule-schema";
import type { PTIScheduleRead } from "../model/types";
import { cn } from "@/shared/lib/cn";
import { toIsoDate } from "@/shared/lib/format";
import { useSingleCompanyId } from "@/shared/tenancy";
import {
  EditDateField,
  EditSelectField,
  EditTextField,
  FloatingLabel,
  floatingFieldFloatedPadding,
  floatingFieldMultiClassName,
  floatingFieldSelectClassName,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";
import { Switch } from "@/shared/ui/components/switch";
import { Textarea } from "@/shared/ui/components/textarea";
import { TimePicker } from "@/shared/ui/components/time-picker";
import { EntitySelect } from "@/shared/ui/entity-select/entity-select";

const EMPTY_VALUES: PtiScheduleFormValues = {
  name: "",
  instructions: "",
  template_uuid: "",
  schedule_type: "one_time",
  scheduled_date: "",
  start_date: "",
  end_date: "",
  days_of_week: [],
  remind_at: "",
  target_all_drivers: false,
  driver_uuids: [],
};

export interface PtiScheduleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * Which cadence a new schedule gets — the Fleet > PTI tabs each have their own
   * CTA ("One time PTI" / "Recurring PTI"), so the modal takes the cadence from
   * the caller instead of asking for it. Ignored when editing: the record's own
   * cadence wins (the API has no way to switch it anyway).
   */
  defaultScheduleType?: PtiScheduleFormValues["schedule_type"];
  /** Schedule to edit; omit (or `null`) to create a new one. */
  schedule?: PTIScheduleRead | null;
}

/**
 * PTI schedule modal — one 50px-field stack, used to create and to edit. The
 * cadence comes from the caller (or the edited record), not from a switch.
 *
 * One time (Figma 2264:183968): driver, template, instructions, date, remind at.
 * Recurring (Figma 2285:187061): a name ahead of those, and the single date gives
 * way to the start/end window with the "Remind on" weekday row. Either cadence
 * can target every driver instead of a list.
 *
 * `name` is required by the API but absent from the one-time form — that cadence
 * never surfaces it (the One time tab lists occurrences), so a new one-time
 * schedule carries the picked template's name.
 *
 * A schedule belongs to its template's company (`PTIScheduleCreate` sends no
 * `company_uuid`), so the driver picker lists that company's drivers only — and
 * under several selected companies the template is asked first.
 */
export function PtiScheduleDialog({
  open,
  onOpenChange,
  defaultScheduleType = "one_time",
  schedule = null,
}: PtiScheduleDialogProps) {
  const isEdit = schedule !== null;
  const { data: templates } = usePtiTemplatesQuery();
  const createMutation = useCreatePtiScheduleMutation();
  const updateMutation = useUpdatePtiScheduleMutation();
  const isSaving = createMutation.isPending || updateMutation.isPending;

  const form = useForm<PtiScheduleFormValues>({
    resolver: zodResolver(ptiScheduleSchema) as unknown as Resolver<PtiScheduleFormValues>,
    mode: "onSubmit",
    reValidateMode: "onChange",
    defaultValues: { ...EMPTY_VALUES, schedule_type: defaultScheduleType },
  });

  useEffect(() => {
    if (!open) return;
    form.reset(
      schedule ? scheduleToForm(schedule) : { ...EMPTY_VALUES, schedule_type: defaultScheduleType },
    );
  }, [open, form, defaultScheduleType, schedule]);

  const scheduleType = form.watch("schedule_type");
  const startDate = form.watch("start_date");
  const templateUuid = form.watch("template_uuid");
  const targetAllDrivers = form.watch("target_all_drivers");
  // The viewer's own calendar day: through UTC it is already tomorrow on a US evening.
  const today = toIsoDate(new Date());

  const singleCompanyId = useSingleCompanyId();
  const pickedTemplate = (templates ?? []).find((template) => template.uuid === templateUuid);
  // The schedule's company: the record's own on edit, else the picked
  // template's, else the page's one company; `null` = not known yet.
  const companyUuid = schedule
    ? schedule.company.uuid
    : (pickedTemplate?.company.uuid ?? singleCompanyId);
  const severalCompanies = singleCompanyId === null;
  const templateFirst = !isEdit && severalCompanies;

  // A new schedule starts on the company's default checklist. Once per opening,
  // as soon as the templates are in, and never over a template already chosen;
  // under several companies nothing is preselected (the template picks the company).
  const preselected = useRef(false);
  useEffect(() => {
    if (!open) {
      preselected.current = false;
      return;
    }
    if (isEdit || preselected.current || !templates) return;
    preselected.current = true;
    const uuid = defaultTemplateUuid(templates, singleCompanyId);
    if (uuid && !form.getValues("template_uuid")) form.setValue("template_uuid", uuid);
  }, [open, isEdit, templates, singleCompanyId, form]);

  // Drivers picked for one company's template belong to that company only.
  const previousCompanyUuid = useRef(companyUuid);
  useEffect(() => {
    const previous = previousCompanyUuid.current;
    previousCompanyUuid.current = companyUuid;
    if (!isEdit && previous && previous !== companyUuid) form.setValue("driver_uuids", []);
  }, [companyUuid, isEdit, form]);

  const templateOptions = (templates ?? [])
    // An existing schedule stays in its company — so does its template.
    .filter((template) => !schedule || template.company.uuid === schedule.company.uuid)
    .map((template) => ({
      value: template.uuid,
      // Two companies may each keep a "Daily PTI".
      label:
        severalCompanies && template.company.name
          ? `${template.name} · ${template.company.name}`
          : template.name,
    }));

  const templateField = (
    <EditSelectField
      control={form.control}
      name="template_uuid"
      label="Template"
      options={templateOptions}
    />
  );

  // `name` is required by the API but has no field on the one-time form: carry
  // the template's name so the record is still identifiable in the backend. Only
  // for a new schedule — editing must not quietly rename the record.
  useEffect(() => {
    if (isEdit || scheduleType !== "one_time") return;
    const picked = (templates ?? []).find((template) => template.uuid === templateUuid);
    form.setValue("name", picked?.name ?? "One time PTI");
  }, [form, isEdit, scheduleType, templateUuid, templates]);

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      if (schedule) {
        await updateMutation.mutateAsync({ uuid: schedule.uuid, data: formToUpdate(values) });
        showSuccessToast("PTI schedule saved");
      } else {
        await createMutation.mutateAsync(formToCreate(values));
        // The list shows occurrences, and the backend materialises them on the
        // day a schedule is due — so a future date creates nothing to look at
        // yet. Say when it lands instead of leaving an empty list to explain it.
        const dueLater =
          values.schedule_type === "one_time" &&
          values.scheduled_date &&
          values.scheduled_date > today
            ? values.scheduled_date
            : null;
        showSuccessToast(
          dueLater
            ? `PTI scheduled for ${dueLater} — it joins the list that day`
            : "PTI schedule created",
        );
      }
      onOpenChange(false);
    } catch (error) {
      showApiErrorToast(error);
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="flex max-h-[90vh] w-[440px] flex-col gap-0 overflow-hidden rounded-3xl p-0 sm:max-w-[440px]"
      >
        <div className="flex h-[54px] shrink-0 items-center justify-between border-b border-line px-4 py-3">
          <DialogTitle className="text-xl leading-8 font-medium text-label">
            {isEdit ? "Edit PTI" : "Add PTI"}
          </DialogTitle>
          <DialogClose className="cursor-pointer text-base leading-5 font-medium text-status-red outline-none">
            Close
          </DialogClose>
        </div>

        <Form {...form}>
          <form
            onSubmit={(event) => void handleSubmit(event)}
            noValidate
            className="flex min-h-0 flex-1 flex-col"
          >
            {/* One 8px-spaced stack of 50px fields (Figma 2264:183972). */}
            <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto border-b border-line p-4">
              {/* Only the recurring form asks for a name — it titles the cards on
                  the Recurring tab (Figma 2285:187068). */}
              {scheduleType === "recurring" ? (
                <EditTextField control={form.control} name="name" label="Name" />
              ) : null}

              {/* Under several companies the template comes first: it decides
                  whose drivers the picker below lists. */}
              {templateFirst ? templateField : null}

              {/* The switch leads: it decides whether a driver list is asked for
                  at all (`target_all_drivers` makes the picker moot). */}
              <FormField
                control={form.control}
                name="target_all_drivers"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between gap-3 rounded-xl border border-line bg-surface px-3 py-3">
                    <div className="grid gap-0.5">
                      <FormLabel className="text-sm/5 font-medium text-label">
                        All drivers
                      </FormLabel>
                      <p className="text-xs text-label-secondary">
                        Assign to every driver in the company.
                      </p>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />

              {/* A schedule targets a driver list, so the field picks many. */}
              {targetAllDrivers ? null : (
                <FormField
                  control={form.control}
                  name="driver_uuids"
                  render={({ field }) => (
                    <FormItem className="group relative">
                      {/* This picker takes typed input, so the label lifts on
                          focus too — otherwise the search term is drawn straight
                          over it. */}
                      <FloatingLabel floated={field.value.length > 0}>Driver</FloatingLabel>
                      <FormControl>
                        <EntitySelect
                          entityType="driver"
                          multiple
                          value={field.value}
                          onChange={field.onChange}
                          params={{ companyUuid }}
                          disabled={!companyUuid}
                          // No `requireActiveContract`: a PTI may be assigned to a
                          // driver without an active contract. The rows still carry
                          // the contract indicator, they just aren't blocked.
                          placeholder=""
                          className={cn(
                            floatingFieldMultiClassName,
                            field.value.length > 0
                              ? floatingFieldFloatedPadding
                              : // Match the label's lift while focused, so the
                                // typed text clears the shrunk label.
                                "group-focus-within:pt-[22px] group-focus-within:pb-2",
                          )}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              {templateFirst ? null : templateField}

              <FormField
                control={form.control}
                name="instructions"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Textarea
                        {...field}
                        placeholder="Instructions"
                        className="h-[110px] resize-none rounded-[14px] border-line bg-surface p-3 text-sm font-medium text-label shadow-none placeholder:text-label-secondary"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {scheduleType === "one_time" ? (
                <EditDateField
                  control={form.control}
                  name="scheduled_date"
                  label="Date"
                  min={today}
                  hideIcon
                />
              ) : (
                <>
                  <EditDateField
                    control={form.control}
                    name="start_date"
                    label="Start date"
                    min={today}
                    hideIcon
                  />
                  <EditDateField
                    control={form.control}
                    name="end_date"
                    label="End date"
                    min={startDate || today}
                    hideIcon
                  />

                  {/* "Remind on" reads as one more field: the label sits inside a
                      50px-field frame over a row of day chips (Figma 2285:187075). */}
                  <FormField
                    control={form.control}
                    name="days_of_week"
                    render={({ field }) => (
                      <FormItem className="gap-2.5 rounded-xl border border-line bg-surface px-3 py-3">
                        <p className="text-sm/5 font-medium text-label-secondary">Remind on</p>
                        <div className="flex gap-1">
                          {WEEKDAYS.map((day) => {
                            const active = field.value.includes(day.value);
                            return (
                              <button
                                key={day.value}
                                type="button"
                                aria-pressed={active}
                                onClick={() =>
                                  field.onChange(
                                    active
                                      ? field.value.filter((v) => v !== day.value)
                                      : [...field.value, day.value].sort((a, b) => a - b),
                                  )
                                }
                                className={cn(
                                  "min-w-0 flex-1 cursor-pointer rounded-[11px] border px-3 py-2 text-sm/5 font-medium transition-colors",
                                  active
                                    ? "border-primary bg-primary text-white"
                                    : "border-line bg-surface-card text-label hover:border-label-tertiary",
                                )}
                              >
                                {day.short}
                              </button>
                            );
                          })}
                        </div>
                        {/* Off-design, but the API reads an empty selection as
                            every day — silent without a word here. */}
                        <p className="text-xs text-label-secondary">
                          Leave empty to repeat every day.
                        </p>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </>
              )}

              <FormField
                control={form.control}
                name="remind_at"
                render={({ field }) => (
                  <FormItem className="group relative">
                    <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false}>
                      Remind at
                    </FloatingLabel>
                    <FormControl>
                      <TimePicker
                        value={field.value || null}
                        onChange={field.onChange}
                        placeholder=""
                        className={cn(
                          floatingFieldSelectClassName,
                          // The design draws the field bare — no clock glyph.
                          "font-medium [&_svg]:hidden",
                          field.value && floatingFieldFloatedPadding,
                        )}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="flex shrink-0 items-center justify-end gap-2 p-4">
              <Button
                type="button"
                variant="outline"
                disabled={isSaving}
                onClick={() => onOpenChange(false)}
                className="h-9 w-[100px] cursor-pointer rounded-xl shadow-none"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSaving}
                className="h-9 w-[100px] cursor-pointer rounded-xl shadow-none"
              >
                {isSaving ? <Spinner className="size-4" /> : isEdit ? "Save" : "Add PTI"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
