"use client";

import { useState, type ReactNode } from "react";
import { useFieldArray, useWatch, type Control, type UseFormSetValue } from "react-hook-form";
import { Plus, Trash2 } from "lucide-react";
import { APIProvider } from "@vis.gl/react-google-maps";

import { AssigneeSelect } from "@/entities/member";
import {
  LINE_ITEM_KIND_OPTIONS,
  PAYMENT_TYPE_OPTIONS,
  WORK_ORDER_STATUS_CONFIG,
  WORK_ORDER_TYPE_OPTIONS,
  computeCharge,
  computeLineItemTotal,
  computeLinesSubtotal,
  emptyWorkOrderLineItem,
  formatWoMoney,
  type WorkOrderFormValues,
} from "@/features/work-orders";
import { env } from "@/shared/config/env";
import { cn } from "@/shared/lib/cn";
import {
  EditDateField,
  EditEntityField,
  EditSelectField,
  EditTextField,
  EditTimeField,
  EntitySelect,
  FloatingLabel,
  PlacesAutocomplete,
  floatingFieldFloatedPadding,
  floatingFieldInputClassName,
  floatingFieldSelectClassName,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { Switch } from "@/shared/ui/components/switch";

type FormControlProp = { control: Control<WorkOrderFormValues> };

/** The float-label select carries no dot, so the status colours drop out here. */
const STATUS_OPTIONS = WORK_ORDER_STATUS_CONFIG.map(({ value, label }) => ({ value, label }));

/**
 * Group heading inside the form: a 16px semibold label, then a hairline filling
 * the rest of the row. `w-full` is load-bearing — the card is `items-start`, so
 * a group without it shrinks to its widest field's text.
 */
function FieldGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex w-full flex-col gap-2">
      <div className="flex items-center gap-3">
        <h3 className="shrink-0 text-base/5 font-semibold text-label">{title}</h3>
        <span className="h-px min-w-0 flex-1 bg-line" />
      </div>
      <div className="flex w-full flex-col gap-2">{children}</div>
    </section>
  );
}

/**
 * Two fields on one row. Two `minmax(0, 1fr)` tracks rather than a flex row, so
 * a field whose content measures wide (a switch, a picked entity's name) can't
 * pull its half out of line with the rows above it.
 */
function Row({ children }: { children: ReactNode }) {
  return <div className="grid w-full grid-cols-2 gap-2">{children}</div>;
}

/**
 * The assignee picker in the float-label frame — it is a user, not an entity.
 * Only people with access to the work order's company (`companyUuid`).
 */
function AssigneeField({ control, companyUuid }: FormControlProp & { companyUuid: string | null }) {
  return (
    <FormField
      control={control}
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
              placeholder=""
              allowNone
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
  );
}

/**
 * Category → procedure, the cascade the drawer used. Only the procedure is
 * persisted; the category exists to narrow its list, so it stays local state
 * rather than a form field — and the procedure only appears once a category has
 * been chosen, since until then there is nothing to narrow.
 */
function ProcedureFields({
  control,
  setValue,
  companyUuid,
}: FormControlProp & {
  setValue: UseFormSetValue<WorkOrderFormValues>;
  /** The work order's company — its catalog only. */
  companyUuid: string | null;
}) {
  const [category, setCategory] = useState<string | null>(null);

  const categoryField = (
    // A plain div, not a `FormItem`: the category is local state, not a form
    // field — and its label must be the `standalone` variant, since the bound
    // one renders a `FormLabel`, which throws outside a `FormField`.
    <div className="group relative min-w-0 flex-1">
      <FloatingLabel standalone floated={Boolean(category)} floatOnFocus={false}>
        Procedure category
      </FloatingLabel>
      <EntitySelect
        entityType="procedure_category"
        params={{ companyUuid }}
        value={category}
        onChange={(next) => {
          setCategory(next);
          // A procedure picked under the old category may not belong here.
          setValue("procedure_uuid", "");
        }}
        placeholder=""
        allowNone
        className={cn(floatingFieldSelectClassName, category && floatingFieldFloatedPadding)}
      />
    </div>
  );

  // On its own the category takes the full column; once it has an answer the
  // two share a row.
  if (!category) return <div className="flex w-full">{categoryField}</div>;

  return (
    <Row>
      {categoryField}

      <FormField
        control={control}
        name="procedure_uuid"
        render={({ field }) => (
          <FormItem className="group relative min-w-0 flex-1">
            <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false}>
              Procedure
            </FloatingLabel>
            <FormControl>
              <EntitySelect
                entityType="procedure"
                value={field.value || null}
                onChange={(uuid) => field.onChange(uuid ?? "")}
                params={{ category_uuid: category, companyUuid }}
                placeholder=""
                allowNone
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
    </Row>
  );
}

/**
 * Where the work was done. One field: type a free name ("Yard 3") or pick a
 * geocoded suggestion, which also captures the lat/lng pair the service-history
 * map pin needs. Typing again drops a previously captured pin.
 */
function LocationField({
  control,
  setValue,
}: FormControlProp & { setValue: UseFormSetValue<WorkOrderFormValues> }) {
  return (
    <FormField
      control={control}
      name="location"
      render={({ field }) => (
        <FormItem className="group relative min-w-0 flex-1">
          <FloatingLabel floated={Boolean(field.value)}>Location (roadside / other)</FloatingLabel>
          <FormControl>
            <APIProvider apiKey={env.googleMapsApiKey ?? ""}>
              <PlacesAutocomplete
                value={field.value}
                placeholder=""
                className={cn(
                  floatingFieldInputClassName,
                  field.value && floatingFieldFloatedPadding,
                )}
                onInputChange={(text) => {
                  field.onChange(text);
                  setValue("latitude", "");
                  setValue("longitude", "");
                }}
                onSelect={({ lat, lng, label }) => {
                  field.onChange(label);
                  setValue("latitude", String(lat));
                  setValue("longitude", String(lng));
                }}
                onClear={() => {
                  field.onChange("");
                  setValue("latitude", "");
                  setValue("longitude", "");
                }}
              />
            </APIProvider>
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/** The work order's own identity — the block the page opens with, unheaded. */
export function WorkOrderSection({ control }: FormControlProp) {
  return (
    <div className="flex w-full flex-col gap-2">
      <Row>
        <EditTextField control={control} name="work_order_number" label="WO number" />
        <EditSelectField
          control={control}
          name="work_order_type"
          label="Type"
          options={WORK_ORDER_TYPE_OPTIONS}
          required
        />
      </Row>
      {/* Left blank the backend stamps the company's next number, so asking for
          one would only make an operator invent what the system generates. */}
      <p className="text-xs text-label-secondary">
        Leave the WO number blank and it is generated (WO-000042).
      </p>
      <Row>
        <EditSelectField control={control} name="status" label="Status" options={STATUS_OPTIONS} />
        <EditSelectField
          control={control}
          name="payment_type"
          label="Payment type"
          options={PAYMENT_TYPE_OPTIONS}
        />
      </Row>
    </div>
  );
}

/** Who does the work, on whose behalf, and what work it is. */
export function ShopSection({
  control,
  setValue,
  companyUuid,
}: FormControlProp & {
  setValue: UseFormSetValue<WorkOrderFormValues>;
  /** The work order's company: the assignee and the procedure catalog follow it. */
  companyUuid: string | null;
}) {
  return (
    <FieldGroup title="Shop & assignment">
      <Row>
        <EditEntityField control={control} name="vendor_uuid" label="Vendor" entityType="vendor" />
        <AssigneeField control={control} companyUuid={companyUuid} />
      </Row>
      {/* The company shop it's done at: that company's active shop sites, so
          it waits for the company (`null` under several selected companies). */}
      <EditEntityField
        control={control}
        name="site_uuid"
        label="Shop"
        entityType="site"
        params={{ role: "shop", companyUuid }}
        disabled={!companyUuid}
      />
      {/* Re-keyed per company: a category of the previous company starts over. */}
      <ProcedureFields
        key={companyUuid ?? "none"}
        control={control}
        setValue={setValue}
        companyUuid={companyUuid}
      />
    </FieldGroup>
  );
}

/**
 * The unit in the shop, and who was on it. Every picker lists the work order's
 * company only (`companyUuid`) — a unit or driver of another company, or in the
 * pool, is a 400 — and stays disabled until that company is chosen (`null`
 * under several selected companies).
 */
export function EquipmentSection({
  control,
  companyUuid,
}: FormControlProp & { companyUuid: string | null }) {
  // A work order records the unit that went in — one already out with a
  // driver is the normal case, not an unpickable one.
  const unitParams = { companyUuid, allowUnavailable: true };
  const disabled = !companyUuid;
  return (
    <FieldGroup title="Equipment">
      <Row>
        <EditEntityField
          control={control}
          name="truck_uuid"
          label="Truck"
          entityType="truck"
          params={unitParams}
          disabled={disabled}
        />
        <EditEntityField
          control={control}
          name="trailer_uuid"
          label="Trailer"
          entityType="trailer"
          params={unitParams}
          disabled={disabled}
        />
      </Row>
      {/* Neither picker carries the required asterisk — either one satisfies the
          rule — so it is spelled out rather than left to a rejected submit. */}
      <p className="text-xs text-label-secondary">
        A truck or a trailer is required — both together is fine for one shop visit.
      </p>
      <Row>
        <EditEntityField
          control={control}
          name="driver_uuid"
          label="Driver"
          entityType="driver"
          params={{ companyUuid }}
          disabled={disabled}
        />
        <EditEntityField
          control={control}
          name="secondary_driver_uuid"
          label="Second driver"
          entityType="driver"
          params={{ companyUuid }}
          disabled={disabled}
        />
      </Row>
      <Row>
        <EditTextField
          control={control}
          name="odometer"
          label="Odometer"
          inputMode="numeric"
          sanitize={(raw) => raw.replace(/\D/g, "")}
        />
      </Row>
    </FieldGroup>
  );
}

/** When it is booked for, when it is due, and the shop visit itself. */
export function ScheduleSection({
  control,
  setValue,
}: FormControlProp & { setValue: UseFormSetValue<WorkOrderFormValues> }) {
  return (
    <FieldGroup title="Schedule">
      <Row>
        <EditDateField control={control} name="scheduled_on" label="Scheduled on" />
        <EditDateField control={control} name="due_date" label="Due date" />
      </Row>
      <Row>
        <EditDateField control={control} name="checked_in_date" label="Checked in" />
        <EditTimeField control={control} name="checked_in_time" label="Checked in time" />
      </Row>
      <Row>
        <EditDateField control={control} name="checked_out_date" label="Checked out" />
        <EditTimeField control={control} name="checked_out_time" label="Checked out time" />
      </Row>
      <LocationField control={control} setValue={setValue} />
    </FieldGroup>
  );
}

/** What the shop's paperwork calls this job. */
export function ReferencesSection({ control }: FormControlProp) {
  return (
    <FieldGroup title="References">
      <Row>
        <EditTextField control={control} name="invoice_id" label="Invoice ID" />
        <EditTextField control={control} name="reference_number" label="Reference number" />
      </Row>
    </FieldGroup>
  );
}

/** 50px bordered row carrying a label and its switch. */
function TaxIsPercentField({ control }: FormControlProp) {
  return (
    <FormField
      control={control}
      name="tax_is_percent"
      render={({ field }) => (
        <FormItem className="flex h-[50px] min-w-0 flex-row items-center justify-between gap-3 rounded-xl border border-line bg-surface px-3">
          <span className="truncate text-sm/5 font-medium text-label">Tax is percent</span>
          <FormControl>
            <Switch checked={field.value} onCheckedChange={field.onChange} />
          </FormControl>
        </FormItem>
      )}
    />
  );
}

/** One money figure of the preview strip. */
function TotalRow({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className={cn("text-sm", strong ? "font-semibold text-label" : "text-label-secondary")}>
        {label}
      </span>
      <span
        className={cn(
          "tabular-nums",
          strong ? "text-sm font-semibold text-label" : "text-sm text-label",
        )}
      >
        {formatWoMoney(String(value))}
      </span>
    </div>
  );
}

/**
 * Parts and labour, the tax charged on their subtotal, and a running total.
 *
 * The figures here are a preview only: the backend recomputes every total from
 * the rows on save, so nothing the form shows is what gets stored. An untouched
 * blank row is dropped by the mapper rather than posted as a $0 line.
 */
export function LineItemsSection({ control }: FormControlProp) {
  const { fields, append, remove } = useFieldArray({ control, name: "line_items" });

  // Watched rather than read off `fields`: `useFieldArray` snapshots its items,
  // so the preview would freeze at whatever the row was created with.
  const rows = useWatch({ control, name: "line_items" }) ?? [];
  const taxValue = useWatch({ control, name: "tax_value" }) ?? "";
  const taxIsPercent = useWatch({ control, name: "tax_is_percent" }) ?? false;

  const subtotal = computeLinesSubtotal(rows);
  const tax = computeCharge(subtotal, taxValue, taxIsPercent);

  return (
    <FieldGroup title="Line items">
      {fields.map((field, index) => (
        <div
          key={field.id}
          className="flex w-full flex-col gap-2 rounded-xl border border-line bg-surface p-2"
        >
          <Row>
            <EditTextField control={control} name={`line_items.${index}.task_name`} label="Task" />
            <div className="flex min-w-0 flex-1 items-start gap-2">
              <EditSelectField
                control={control}
                name={`line_items.${index}.line_kind`}
                label="Kind"
                options={LINE_ITEM_KIND_OPTIONS}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => remove(index)}
                aria-label="Remove line item"
                className="size-[50px] shrink-0 text-label-secondary hover:text-destructive"
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          </Row>

          <Row>
            <EditTextField
              control={control}
              name={`line_items.${index}.parts_cost`}
              label="Parts $"
              inputMode="decimal"
            />
            <EditTextField
              control={control}
              name={`line_items.${index}.parts_qty`}
              label="Qty"
              inputMode="decimal"
            />
          </Row>

          <Row>
            <EditTextField
              control={control}
              name={`line_items.${index}.labor_cost`}
              label="Labor $"
              inputMode="decimal"
            />
            <EditTextField
              control={control}
              name={`line_items.${index}.labor_hours`}
              label="Hours"
              inputMode="decimal"
            />
          </Row>

          <div className="flex items-center justify-end gap-2 pr-1">
            <span className="text-xs text-label-secondary">Line total</span>
            <span className="text-sm font-medium tabular-nums text-label">
              {formatWoMoney(String(computeLineItemTotal(rows[index] ?? {})))}
            </span>
          </div>
        </div>
      ))}

      <Button
        type="button"
        variant="outline"
        onClick={() => append(emptyWorkOrderLineItem)}
        className="h-9 w-fit cursor-pointer gap-1.5 rounded-[10px] border-line shadow-none"
      >
        <Plus className="size-4" />
        Add line item
      </Button>

      <Row>
        <EditTextField control={control} name="tax_value" label="Tax value" inputMode="decimal" />
        <TaxIsPercentField control={control} />
      </Row>

      {fields.length > 0 ? (
        <div className="flex w-full flex-col gap-1 rounded-xl border border-line bg-surface px-3 py-2">
          <TotalRow label="Subtotal" value={subtotal} />
          <TotalRow label="Tax" value={tax} />
          <TotalRow label="Total" value={subtotal + tax} strong />
        </div>
      ) : null}
    </FieldGroup>
  );
}
