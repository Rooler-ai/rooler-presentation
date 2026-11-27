"use client";

import type { UseFormReturn } from "react-hook-form";

import type { EditWorkOrderGeneralFormValues } from "@/shared/schemas";
import { EditEntityField, EditSelectField, EditTextField } from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import {
  WORK_ORDER_PRIORITY_CONFIG,
  WORK_ORDER_STATUS_CONFIG,
  WORK_ORDER_TYPE_OPTIONS,
} from "../../../model/status-config";

const STATUS_OPTIONS = WORK_ORDER_STATUS_CONFIG.map((entry) => ({
  value: entry.value,
  label: entry.label,
}));

const PRIORITY_OPTIONS = WORK_ORDER_PRIORITY_CONFIG.map((entry) => ({
  value: entry.value,
  label: entry.label,
}));

/**
 * Aside "General" form of the edit mode — the form-mode counterpart of the
 * sidebar `WorkOrderGeneralCard`, same shell as the truck detail page's
 * `TruckDetailsEditPanel`. Carries `location` (where the issue is) too — not
 * the shop's address, which is its own card (`WorkOrderLocationEditCard`) in
 * the main column. Tags edit in view mode and have no field here, same
 * precedent as the truck sidebar.
 */
export function WorkOrderGeneralEditPanel({
  form,
  companyUuid,
  siteName,
}: {
  form: UseFormReturn<EditWorkOrderGeneralFormValues>;
  /** The work order's company — the procedure catalog is that company's. */
  companyUuid: string;
  /** The saved shop's name — shown when the site was deleted since (the picker can't resolve it). */
  siteName?: string | null;
}) {
  const category = form.watch("procedure_category_uuid");

  return (
    <section className="flex min-h-full flex-col gap-3 bg-surface px-4 pt-3 pb-4">
      <h3 className="text-lg/6 font-semibold text-label">General</h3>
      <div className="h-px bg-line" />

      <Form {...form}>
        <div className="flex flex-col gap-1.5">
          <EditTextField
            control={form.control}
            name="work_order_number"
            label="Work order number"
          />
          <EditSelectField
            control={form.control}
            name="status"
            label="Status"
            options={STATUS_OPTIONS}
          />
          <EditSelectField
            control={form.control}
            name="priority"
            label="Priority"
            options={PRIORITY_OPTIONS}
          />
          <EditSelectField
            control={form.control}
            name="work_order_type"
            label="Type"
            options={WORK_ORDER_TYPE_OPTIONS}
          />
          <EditEntityField
            control={form.control}
            name="procedure_category_uuid"
            label="Category"
            entityType="procedure_category"
            params={{ companyUuid }}
          />
          <EditEntityField
            control={form.control}
            name="procedure_uuid"
            label="Procedure"
            entityType="procedure"
            params={category ? { category_uuid: category, companyUuid } : { companyUuid }}
          />
          {/* The company shop it's done at — that company's active shop sites. */}
          <EditEntityField
            control={form.control}
            name="site_uuid"
            label="Shop"
            entityType="site"
            params={{ role: "shop", companyUuid }}
            selectedLabel={siteName}
          />
          <EditTextField
            control={form.control}
            name="location"
            label="Location (roadside / other)"
          />
        </div>
      </Form>
    </section>
  );
}
