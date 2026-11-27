"use client";

import { useEffect, useRef } from "react";
import type { UseFormReturn } from "react-hook-form";

import { AssigneeSelect } from "@/entities/member";
import { cn } from "@/shared/lib/cn";
import {
  DetailSideCard,
  EditDateField,
  EditEntityField,
  EditSwitchField,
  EditTextField,
  EditTextareaField,
  FloatingLabel,
  SegmentedControl,
  floatingFieldFloatedPadding,
  floatingFieldSelectClassName,
} from "@/shared/ui";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";

import type { MaintenanceEditFormValues } from "../../../model/maintenance-form-schema";
import type { MaintenanceRead } from "../../../model/types";
import {
  MaintenanceRecordTimestamps,
  MaintenanceStatusBadge,
  maintenanceHeading,
} from "../maintenance-detail-rail";

const UNIT_OPTIONS = [
  { value: "truck", label: "Truck" },
  { value: "trailer", label: "Trailer" },
] as const;

const digitsOnly = (raw: string) => raw.replace(/\D/g, "");

export interface MaintenanceEditRailProps {
  form: UseFormReturn<MaintenanceEditFormValues>;
  /** The saved record — title fallback, the due-state badge and the timestamps. */
  maintenance: MaintenanceRead;
}

/**
 * Edit face of the right rail: the same three `DetailSideCard` frames and field
 * order as `MaintenanceDetailRail`, so pressing Edit moves nothing. Nothing here
 * saves on its own — the draft is committed by the header's Save.
 */
export function MaintenanceEditRail({ form, maintenance }: MaintenanceEditRailProps) {
  const unitType = form.watch("unit_type");
  const draftTitle = form.watch("title");
  const categoryUuid = form.watch("procedure_category_uuid");
  const trackByDate = form.watch("track_by_date");
  const trackByMiles = form.watch("track_by_miles");

  /* A procedure belongs to a category, so a CHANGE of category drops the stale
     procedure. Keyed off the previous value, not off mount: seeding the form
     with an existing pair must not wipe the procedure it came with. */
  const previousCategory = useRef(categoryUuid);
  useEffect(() => {
    if (previousCategory.current === categoryUuid) return;
    previousCategory.current = categoryUuid;
    if (form.getValues("procedure_uuid")) {
      form.setValue("procedure_uuid", "", { shouldDirty: true });
    }
  }, [categoryUuid, form]);

  return (
    <Form {...form}>
      <DetailSideCard
        title={draftTitle?.trim() || maintenanceHeading(maintenance)}
        className="[&_h3]:min-w-0 [&_h3]:truncate"
        action={<MaintenanceStatusBadge maintenance={maintenance} />}
      >
        <EditTextField control={form.control} name="title" label="Name" required />

        {/* The API takes exactly one of truck/trailer, so the draft carries a
            type and one id. Switching type clears the id rather than carrying a
            truck uuid into a trailer field. */}
        <SegmentedControl
          options={UNIT_OPTIONS}
          value={unitType}
          onValueChange={(next) => {
            form.setValue("unit_type", next, { shouldDirty: true });
            form.setValue("unit_uuid", "", { shouldDirty: true });
          }}
          ariaLabel="Unit type"
        />
        <EditEntityField
          control={form.control}
          name="unit_uuid"
          label={unitType === "trailer" ? "Trailer" : "Truck"}
          entityType={unitType === "trailer" ? "trailer" : "truck"}
          // The item's company only — another company's unit is a 400.
          params={{ companyUuid: maintenance.company.uuid, allowUnavailable: true }}
          required
        />

        <EditEntityField
          control={form.control}
          name="procedure_category_uuid"
          label="Category"
          entityType="procedure_category"
          params={{ companyUuid: maintenance.company.uuid }}
        />
        <EditEntityField
          control={form.control}
          name="procedure_uuid"
          label="Procedure"
          entityType="procedure"
          disabled={!categoryUuid}
          params={{
            category_uuid: categoryUuid || undefined,
            companyUuid: maintenance.company.uuid,
          }}
        />

        {/* The company's own member picker (departments, avatars), not the
            generic user source EditEntityField would reach for. */}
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
                  companyUuid={maintenance.company.uuid}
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

        <EditSwitchField control={form.control} name="is_recurring" label="Recurring" />
        <EditSwitchField control={form.control} name="is_active" label="Active" />
        <EditTextareaField control={form.control} name="note" label="Description" />
        <MaintenanceRecordTimestamps maintenance={maintenance} />
      </DetailSideCard>

      <DetailSideCard title="Tracking by date">
        <EditSwitchField control={form.control} name="track_by_date" label="Track by date" />
        {trackByDate ? (
          <>
            <EditDateField control={form.control} name="next_due_date" label="Next due" required />
            <EditTextField
              control={form.control}
              name="date_interval_days"
              label="Interval, days"
              inputMode="numeric"
              sanitize={digitsOnly}
            />
            <EditTextField
              control={form.control}
              name="date_advance_notice_days"
              label="Advance notice, days"
              inputMode="numeric"
              sanitize={digitsOnly}
            />
          </>
        ) : null}
      </DetailSideCard>

      {/* The rail's last card grows to the bottom of the band on a tall screen,
          so the page's gray never shows under it. */}
      <DetailSideCard title="Tracking by miles" className="flex-1">
        <EditSwitchField control={form.control} name="track_by_miles" label="Track by miles" />
        {trackByMiles ? (
          <>
            <EditTextField
              control={form.control}
              name="next_due_miles"
              label="Next due, mi"
              inputMode="numeric"
              sanitize={digitsOnly}
              required
            />
            <EditTextField
              control={form.control}
              name="odometer_interval_miles"
              label="Interval, mi"
              inputMode="numeric"
              sanitize={digitsOnly}
            />
            <EditTextField
              control={form.control}
              name="miles_advance_notice"
              label="Advance notice, mi"
              inputMode="numeric"
              sanitize={digitsOnly}
            />
          </>
        ) : null}
      </DetailSideCard>
    </Form>
  );
}
