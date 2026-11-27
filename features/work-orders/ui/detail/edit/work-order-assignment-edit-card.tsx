"use client";

import type { UseFormReturn } from "react-hook-form";

import { AssigneeSelect } from "@/entities/member";
import type { EditWorkOrderAssignmentFormValues } from "@/shared/schemas";
import {
  DateTimeField,
  EditCardShell,
  EditDateField,
  EditEntityField,
  EditFieldRow,
  EditTextField,
  FloatingLabel,
} from "@/shared/ui";
import {
  floatingFieldFloatedPadding,
  floatingFieldSelectClassName,
} from "@/shared/ui/floating-label-field";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { IconUserCheck01 } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

/**
 * "Assignment" edit-mode card of the work order detail page — who/what the
 * work order is on plus its schedule (dates, check-in/out, odometer), same
 * `EditCardShell` chrome as the other edit cards. Assignee and Checked
 * In/Out have no ready-made `Edit*Field` wrapper, so they're manually
 * wrapped, the same technique `TruckEditMain` uses for its Fleet Manager
 * field.
 *
 * The unit / driver pickers list the work order's company only
 * (`companyUuid`): one of another company, or in the pool, is a 400.
 */
export function WorkOrderAssignmentEditCard({
  form,
  companyUuid,
}: {
  form: UseFormReturn<EditWorkOrderAssignmentFormValues>;
  companyUuid: string;
}) {
  const unitParams = { companyUuid, allowUnavailable: true };
  return (
    <EditCardShell icon={IconUserCheck01} title="Assignment">
      <Form {...form}>
        <EditEntityField
          control={form.control}
          name="truck_uuid"
          label="Truck"
          entityType="truck"
          params={unitParams}
        />
        <EditEntityField
          control={form.control}
          name="trailer_uuid"
          label="Trailer"
          entityType="trailer"
          params={unitParams}
        />
        <EditEntityField
          control={form.control}
          name="driver_uuid"
          label="Driver"
          entityType="driver"
          params={{ companyUuid }}
        />
        <EditEntityField
          control={form.control}
          name="secondary_driver_uuid"
          label="Second driver"
          entityType="driver"
          params={{ companyUuid }}
        />
        <FormField
          control={form.control}
          name="assignee_uuid"
          render={({ field }) => (
            <FormItem className="group relative min-w-0 flex-1">
              <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false}>
                Assignee
              </FloatingLabel>
              <FormControl>
                <AssigneeSelect
                  value={field.value || null}
                  onChange={(uuid) => field.onChange(uuid ?? "")}
                  companyUuid={companyUuid}
                  allowNone
                  placeholder=""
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

        <EditFieldRow>
          <EditDateField control={form.control} name="scheduled_on" label="Scheduled on" />
          <EditDateField control={form.control} name="due_date" label="Due date" />
        </EditFieldRow>

        <FormField
          control={form.control}
          name="checked_in_at"
          render={({ field }) => (
            <FormItem className="min-w-0 flex-1">
              <p className="mb-1 text-sm/5 font-medium text-label-secondary">Checked in</p>
              <FormControl>
                <DateTimeField value={field.value} onChange={field.onChange} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="checked_out_at"
          render={({ field }) => (
            <FormItem className="min-w-0 flex-1">
              <p className="mb-1 text-sm/5 font-medium text-label-secondary">Checked out</p>
              <FormControl>
                <DateTimeField value={field.value} onChange={field.onChange} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <EditTextField
          control={form.control}
          name="odometer"
          label="Odometer, mi"
          inputMode="numeric"
          sanitize={(raw) => raw.replace(/[^\d]/g, "")}
        />
      </Form>
    </EditCardShell>
  );
}
