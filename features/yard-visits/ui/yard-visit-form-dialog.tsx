"use client";

import { useEffect, useId, useMemo } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";

import type { YardVisitRead } from "@/shared/api/generated/models";
import { yardVisitFormSchema, type YardVisitFormValues } from "@/shared/schemas";
import { useResetOnCompanyChange, useSingleCompanyId, withCompanyUuid } from "@/shared/tenancy";
import {
  CompanyField,
  DateTimeField,
  EditDateField,
  EditEntityField,
  EditSelectField,
  EditTextField,
  EditTextareaField,
  FormModal,
  FormModalFooter,
  setCompanyChoiceError,
} from "@/shared/ui";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";

import { useCreateYardVisit, useUpdateYardVisit, useYardSettings } from "../hooks/use-yard-visits";
import { YARD_VISIT_PURPOSE_OPTIONS } from "../model/labels";
import {
  yardVisitCreateBody,
  yardVisitFormDefaults,
  yardVisitFormValues,
  yardVisitUpdateBody,
} from "../model/visit-form";

const HINT_CLASS = "-mt-1 text-[13px] text-label-secondary";

/**
 * Plan a yard visit, or change one that is still planned (`visit` given): the
 * driver and the company are fixed once it exists. The pickers are scoped to
 * the visit's company, so under several companies the company comes first.
 */
export function YardVisitFormDialog({
  open,
  onOpenChange,
  visit,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  visit?: YardVisitRead;
  onSaved?: (uuid: string) => void;
}) {
  const formId = useId();
  const single = useSingleCompanyId();
  const create = useCreateYardVisit();
  const update = useUpdateYardVisit(visit?.uuid ?? "");
  const pending = create.isPending || update.isPending;

  const form = useForm<YardVisitFormValues>({
    resolver: zodResolver(yardVisitFormSchema),
    defaultValues: yardVisitFormDefaults(single ?? ""),
  });
  useResetOnCompanyChange(
    form,
    ["driver_uuid", "yard_uuid", "truck_uuid", "trailer_uuid", "new_truck_uuid"],
    "",
  );

  useEffect(() => {
    if (open) form.reset(visit ? yardVisitFormValues(visit) : yardVisitFormDefaults(single ?? ""));
  }, [open, single, visit, form]);

  const companyUuid = useWatch({ control: form.control, name: "company_uuid" }) || null;
  const purpose = useWatch({ control: form.control, name: "purpose" });
  const yardUuid = useWatch({ control: form.control, name: "yard_uuid" });
  const pickerParams = useMemo(() => (companyUuid ? { companyUuid } : undefined), [companyUuid]);
  const yardParams = useMemo(
    () => (companyUuid ? { role: "parking", companyUuid } : undefined),
    [companyUuid],
  );
  const settings = useYardSettings(open ? companyUuid : null);
  const noYards = settings.data?.yards.length === 0;
  const noCompany = !companyUuid;

  const submit = form.handleSubmit((values) => {
    if (visit) {
      const body = yardVisitUpdateBody(values, visit);
      if (Object.keys(body).length === 0) {
        onOpenChange(false);
        return;
      }
      update.mutate(body, {
        onSuccess: (saved) => {
          onOpenChange(false);
          onSaved?.(saved.uuid);
        },
      });
      return;
    }
    create.mutate(withCompanyUuid(yardVisitCreateBody(values), values.company_uuid, single), {
      onSuccess: (saved) => {
        onOpenChange(false);
        onSaved?.(saved.uuid);
      },
      onError: (error) => {
        // The toast (the server's sentence) comes from the hook.
        setCompanyChoiceError(error, form.setError);
      },
    });
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title={visit ? "Change the visit" : "Plan a yard visit"}
      size="md"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => onOpenChange(false)}
          submitLabel={visit ? "Save" : "Plan visit"}
          pendingLabel="Saving…"
          isPending={pending}
        />
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-3">
          {visit ? null : <CompanyField disabled={pending} />}
          <EditEntityField
            control={form.control}
            name="driver_uuid"
            label="Driver"
            entityType="driver"
            params={pickerParams}
            selectedLabel={visit?.driver.name}
            required
            disabled={pending || noCompany || Boolean(visit)}
          />
          <EditSelectField
            control={form.control}
            name="purpose"
            label="Purpose"
            options={YARD_VISIT_PURPOSE_OPTIONS}
            required
            disabled={pending}
          />
          <FormField
            control={form.control}
            name="planned_at"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Planned for <span className="text-accent-red">*</span>
                </FormLabel>
                <FormControl>
                  <DateTimeField value={field.value} onChange={field.onChange} disabled={pending} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <EditEntityField
            control={form.control}
            name="yard_uuid"
            label="Yard"
            entityType="site"
            params={yardParams}
            selectedLabel={visit?.yard?.name}
            disabled={pending || noCompany}
          />
          <EditTextField
            control={form.control}
            name="location_text"
            label="Or type the location"
            disabled={pending || Boolean(yardUuid)}
          />
          {noYards ? (
            <p className={HINT_CLASS}>
              This company has no yards yet. Type the location, or add yards under Settings › Sites
              with the parking role.
            </p>
          ) : null}
          <EditEntityField
            control={form.control}
            name="truck_uuid"
            label="Truck"
            entityType="truck"
            params={pickerParams}
            selectedLabel={visit?.truck?.name}
            disabled={pending || noCompany}
          />
          <EditEntityField
            control={form.control}
            name="trailer_uuid"
            label="Trailer"
            entityType="trailer"
            params={pickerParams}
            selectedLabel={visit?.trailer?.name}
            disabled={pending || noCompany}
          />
          {visit ? null : (
            <p className={HINT_CLASS}>Left empty, the driver’s own truck and trailer are used.</p>
          )}
          {purpose === "truck_change" ? (
            <>
              <EditEntityField
                control={form.control}
                name="new_truck_uuid"
                label="New truck"
                entityType="truck"
                params={pickerParams}
                selectedLabel={visit?.new_truck?.name}
                disabled={pending || noCompany}
              />
              <p className={HINT_CLASS}>
                The truck the driver leaves with. You can add it later, but check-in needs it.
              </p>
            </>
          ) : null}
          {purpose === "vacation_drop_off" ? (
            <EditDateField
              control={form.control}
              name="return_on"
              label="Back on"
              disabled={pending}
            />
          ) : null}
          <EditTextareaField
            control={form.control}
            name="comment"
            label="Note"
            disabled={pending}
          />
        </form>
      </Form>
    </FormModal>
  );
}
