"use client";

import { type ReactNode } from "react";
import { useFieldArray, type Control } from "react-hook-form";
import { Plus, Trash2 } from "lucide-react";

import { emptyInspectionViolation, type CreateInspectionFormValues } from "@/shared/schemas";
import { EditFieldRow, EditTextField } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { FormControl, FormField, FormItem } from "@/shared/ui/components/form";
import { Switch } from "@/shared/ui/components/switch";

type FormControlProp = { control: Control<CreateInspectionFormValues> };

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

/** Two fields on one row, in equal tracks whatever they contain. */
function Row({ children }: { children: ReactNode }) {
  return <div className="grid w-full grid-cols-2 gap-2">{children}</div>;
}

/** One grid row's frame: the fields, with the remove button in its corner. */
function GridRow({ children, onRemove }: { children: ReactNode; onRemove: () => void }) {
  return (
    <div className="flex w-full items-start gap-2 rounded-xl border border-line bg-surface p-2">
      <div className="flex min-w-0 flex-1 flex-col gap-2">{children}</div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={onRemove}
        aria-label="Remove row"
        className="size-[50px] shrink-0 text-label-secondary hover:text-destructive"
      >
        <Trash2 className="size-4" />
      </Button>
    </div>
  );
}

function AddRowButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button
      type="button"
      variant="outline"
      onClick={onClick}
      className="h-9 w-fit cursor-pointer gap-1.5 rounded-[10px] border-line shadow-none"
    >
      <Plus className="size-4" />
      {label}
    </Button>
  );
}

/**
 * The cited regulations. `code` is what identifies a violation, so a row
 * without one is dropped on submit rather than sent and rejected; severity and
 * the out-of-service consequence are computed backend-side from these rows.
 */
export function ViolationsSection({ control }: FormControlProp) {
  const { fields, append, remove } = useFieldArray({ control, name: "violations" });

  return (
    <FieldGroup title="Violations">
      {fields.map((field, index) => (
        <GridRow key={field.id} onRemove={() => remove(index)}>
          <Row>
            <EditTextField control={control} name={`violations.${index}.code`} label="Code" />
            <EditTextField control={control} name={`violations.${index}.unit`} label="Unit" />
          </Row>
          <EditFieldRow className="w-full gap-2">
            <EditTextField
              control={control}
              name={`violations.${index}.description`}
              label="Description"
            />
          </EditFieldRow>
          <Row>
            <EditTextField
              control={control}
              name={`violations.${index}.fine_amount`}
              label="Fine"
              inputMode="decimal"
            />
            <FormField
              control={control}
              name={`violations.${index}.out_of_service`}
              render={({ field: switchField }) => (
                <FormItem className="flex h-[50px] min-w-0 flex-row items-center justify-between gap-3 rounded-xl border border-line bg-surface px-3">
                  <span className="truncate text-sm/5 font-medium text-label">Out of service</span>
                  <FormControl>
                    <Switch checked={switchField.value} onCheckedChange={switchField.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />
          </Row>
        </GridRow>
      ))}

      <AddRowButton label="Add violation" onClick={() => append(emptyInspectionViolation)} />
    </FieldGroup>
  );
}
