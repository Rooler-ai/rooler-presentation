"use client";

import { useEffect, useRef } from "react";
import type { UseFormReturn } from "react-hook-form";

import { AssigneeSelect } from "@/entities/member";
import type { EditIssueDetailFormValues } from "@/shared/schemas";
import {
  DetailSideCard,
  EditDateField,
  EditEntityField,
  EditSelectField,
  FloatingLabel,
  SegmentedControl,
  floatingFieldFloatedPadding,
  floatingFieldSelectClassName,
} from "@/shared/ui";
import { cn } from "@/shared/lib/cn";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";

import { getDisplayStatusInfo } from "../../../model/display-status-config";
import { ISSUE_STATUS_COLUMNS } from "../../../model/status-columns";
import type { IssueRead } from "../../../model/types";
import { IssueRecordTimestamps, IssueStatusBadges } from "../issue-detail-sidebar";

const STATUS_OPTIONS = ISSUE_STATUS_COLUMNS.map((column) => ({
  value: column.id,
  label: column.label,
}));

const UNIT_OPTIONS = [
  { value: "truck", label: "Truck" },
  { value: "trailer", label: "Trailer" },
] as const;

export interface IssueEditSidebarProps {
  form: UseFormReturn<EditIssueDetailFormValues>;
  /** The saved record — for the title fallback (`Task #N`), the due-state badge and the timestamps. */
  issue: IssueRead;
}

/**
 * Edit face of the right rail's fields panel. The same `DetailSideCard` frame
 * and field order as `IssueDetailSidebar` (title, rule, rows), so pressing
 * Edit moves nothing; the title itself is edited in the main column's Name
 * field and only mirrored here. The lifecycle badge follows the DRAFT status
 * so it answers the select beside it; the due-state badge stays the saved one
 * (the backend derives it on save).
 */
export function IssueEditSidebar({ form, issue }: IssueEditSidebarProps) {
  const unitType = form.watch("unit_type");
  const draftTitle = form.watch("title");
  const draftStatus = form.watch("status");
  const taskNumber = issue.issue_number != null ? `Task #${issue.issue_number}` : "Task";
  const categoryUuid = form.watch("procedure_category_uuid");
  const status = ISSUE_STATUS_COLUMNS.find((column) => column.id === draftStatus);
  const displayStatus = getDisplayStatusInfo(issue.display_status);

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
      {/* Float-label fields carry their own labels, so the read face's 132px
          label column has no edit-mode twin; only the 8px row rhythm is kept. */}
      <DetailSideCard
        title={draftTitle?.trim() || taskNumber}
        className="[&_h3]:min-w-0 [&_h3]:truncate"
        action={<IssueStatusBadges status={status} displayStatus={displayStatus} />}
      >
        <EditSelectField
          control={form.control}
          name="status"
          label="Status"
          options={STATUS_OPTIONS}
          required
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
                  companyUuid={issue.company.uuid}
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

        <EditEntityField
          control={form.control}
          name="driver_uuid"
          label="Driver"
          entityType="driver"
          // The issue's company only — another company's driver is a 400.
          params={{ companyUuid: issue.company.uuid }}
        />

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
          params={{ companyUuid: issue.company.uuid, allowUnavailable: true }}
          required
        />

        <EditEntityField
          control={form.control}
          name="procedure_category_uuid"
          label="Category"
          entityType="procedure_category"
          params={{ companyUuid: issue.company.uuid }}
        />
        <EditEntityField
          control={form.control}
          name="procedure_uuid"
          label="Procedure"
          entityType="procedure"
          disabled={!categoryUuid}
          params={{ category_uuid: categoryUuid || undefined, companyUuid: issue.company.uuid }}
        />

        <EditEntityField
          control={form.control}
          name="work_order_uuid"
          label="Work order"
          entityType="work_order"
          params={{ companyUuid: issue.company.uuid }}
        />

        <EditDateField control={form.control} name="due_date" label="Due date" />
        <IssueRecordTimestamps issue={issue} />
      </DetailSideCard>
    </Form>
  );
}
