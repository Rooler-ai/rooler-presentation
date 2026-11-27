"use client";

import type { Control } from "react-hook-form";
import type { ReactNode } from "react";

import type { CreateInspectionFormValues } from "@/shared/schemas";
import {
  EditDateField,
  EditEntityField,
  EditFieldRow,
  EditSelectField,
  EditTextField,
  EditTimeField,
  FloatingLabel,
} from "@/shared/ui";
import { FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { Switch } from "@/shared/ui/components/switch";
import { Textarea } from "@/shared/ui/components/textarea";

import {
  INSPECTION_DATA_Q_OPTIONS,
  INSPECTION_FREQUENCY_OPTIONS,
  INSPECTION_LEVEL_OPTIONS,
  INSPECTION_TYPE_OPTIONS,
} from "../../model";

type FormControlProp = { control: Control<CreateInspectionFormValues> };

/**
 * Fields a host can pin: opened from a truck's own Inspections tab, the truck
 * is not a choice — it is the page you are standing on.
 */
export type InspectionLockedField =
  "first_driver_uuid" | "second_driver_uuid" | "truck_uuid" | "trailer_uuid" | "load_uuid";

/** Enum options carry a dot colour the float-label select has no slot for. */
const plain = (options: ReadonlyArray<{ value: string; label: string }>) =>
  options.map(({ value, label }) => ({ value, label }));

/**
 * Group heading inside a step (Figma 1971:159339): a 16px semibold label, a
 * 12px gap, then a hairline filling the rest of the row. Its fields sit 8px
 * below it, the same gap that separates them from each other.
 */
function FieldGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center gap-3">
        <h3 className="shrink-0 text-base/5 font-semibold text-label">{title}</h3>
        <span className="h-px min-w-0 flex-1 bg-line" />
      </div>
      <div className="flex flex-col gap-2">{children}</div>
    </section>
  );
}

/** Two fields on one row, 8px apart as the design draws them. */
function Row({ children }: { children: ReactNode }) {
  return <EditFieldRow className="gap-2">{children}</EditFieldRow>;
}

/** 50px bordered row carrying a label and its switch (Figma 1971:159318). */
function SwitchField({
  control,
  name,
  label,
}: FormControlProp & { name: "violation_found" | "fee_is_percent"; label: string }) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className="flex h-[50px] min-w-0 flex-1 flex-row items-center justify-between gap-3 rounded-xl border border-line bg-surface px-3">
          <span className="truncate text-sm/5 font-medium text-label">{label}</span>
          <FormControl>
            <Switch checked={field.value} onCheckedChange={field.onChange} />
          </FormControl>
        </FormItem>
      )}
    />
  );
}

/**
 * Step 1 — who and what was inspected, and how the record is classified.
 *
 * The driver / unit pickers list the inspection's company only (`companyUuid`:
 * the record's company on edit, the create form's pick) — one of another
 * company, or in the pool, is a 400 — and stay disabled while it is `null`
 * (several companies selected, none chosen yet).
 */
export function DriversEquipmentStep({
  control,
  lockedFields,
  companyUuid,
}: FormControlProp & {
  lockedFields?: ReadonlyArray<InspectionLockedField>;
  companyUuid: string | null;
}) {
  const isLocked = (field: InspectionLockedField) => lockedFields?.includes(field) ?? false;
  const isDisabled = (field: InspectionLockedField) => isLocked(field) || !companyUuid;
  // An inspection records which unit was looked at — one already out with a
  // driver is the normal case, not an unpickable one.
  const unitParams = { companyUuid, allowUnavailable: true };

  return (
    <>
      <FieldGroup title="Drivers & equipment">
        <Row>
          <EditEntityField
            control={control}
            name="first_driver_uuid"
            label="First driver"
            entityType="driver"
            params={{ companyUuid }}
            disabled={isDisabled("first_driver_uuid")}
            required
          />
          <EditEntityField
            control={control}
            name="second_driver_uuid"
            label="Second driver"
            entityType="driver"
            params={{ companyUuid }}
            disabled={isDisabled("second_driver_uuid")}
          />
        </Row>
        <Row>
          <EditEntityField
            control={control}
            name="truck_uuid"
            label="Truck"
            entityType="truck"
            params={unitParams}
            disabled={isDisabled("truck_uuid")}
            required
          />
          <EditEntityField
            control={control}
            name="trailer_uuid"
            label="Trailer"
            entityType="trailer"
            params={unitParams}
            disabled={isDisabled("trailer_uuid")}
          />
        </Row>
        <EditEntityField
          control={control}
          name="load_uuid"
          label="Load"
          entityType="load"
          params={{ companyUuid }}
          disabled={isDisabled("load_uuid")}
        />
      </FieldGroup>

      <FieldGroup title="Classification">
        <Row>
          <EditSelectField
            control={control}
            name="type"
            label="Type"
            options={plain(INSPECTION_TYPE_OPTIONS)}
          />
          {/* No Status picker: the backend dropped the field, so there is
              nothing to write. The list still shows a status, derived from
              settlement — see `model/status-config.ts`. */}
          <EditSelectField
            control={control}
            name="frequency"
            label="Frequency"
            options={plain(INSPECTION_FREQUENCY_OPTIONS)}
          />
          <EditSelectField
            control={control}
            name="inspection_level"
            label="Inspection Level"
            options={plain(INSPECTION_LEVEL_OPTIONS)}
            required
          />
        </Row>
        <EditSelectField
          control={control}
          name="data_q"
          label="Data Q"
          options={plain(INSPECTION_DATA_Q_OPTIONS)}
        />
      </FieldGroup>
    </>
  );
}

/** Step 2 — when it happened and what it is still owed, and where. */
export function DatesLocationStep({ control }: FormControlProp) {
  return (
    <>
      <FieldGroup title="Date">
        <Row>
          <EditDateField
            control={control}
            name="inspection_date"
            label="Inspection date"
            required
          />
          <EditDateField control={control} name="due_date" label="Due date" />
        </Row>
        <Row>
          <EditDateField control={control} name="court_date" label="Court date" />
          <EditDateField control={control} name="expires" label="Expires" />
        </Row>
        <EditTimeField control={control} name="court_time" label="Court time" />
      </FieldGroup>

      <FieldGroup title="Location">
        <EditTextField control={control} name="location" label="Location" required />
        <Row>
          <EditTextField control={control} name="city" label="City" required />
          <EditTextField control={control} name="state" label="State" required />
        </Row>
      </FieldGroup>
    </>
  );
}

/** Step 3 — the fee it carries, whether a violation was found, and the note. */
export function FeesFindingsStep({ control }: FormControlProp) {
  return (
    <FieldGroup title="Fees & findings">
      <EditTextField control={control} name="fee_value" label="Fee value" />
      <Row>
        <SwitchField control={control} name="violation_found" label="Violation found" />
        <SwitchField control={control} name="fee_is_percent" label="Fee is percent" />
      </Row>
      <FormField
        control={control}
        name="note"
        render={({ field }) => (
          <FormItem className="group relative min-w-0 flex-1">
            <FloatingLabel floated={Boolean(field.value)}>Note</FloatingLabel>
            <FormControl>
              <Textarea
                {...field}
                value={field.value ?? ""}
                rows={4}
                className="min-h-[110px] resize-none rounded-xl border-line bg-surface px-3 pt-6 pb-2 text-sm/5 font-medium text-label shadow-none"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </FieldGroup>
  );
}
