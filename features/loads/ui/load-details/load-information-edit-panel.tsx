"use client";

import type { ReactNode } from "react";
import { useController, type UseFormReturn } from "react-hook-form";

import type { EditLoadFormValues } from "@/shared/schemas";
import { EntitySelect, ManagerSelect } from "@/shared/ui";
import { FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";

import { EditSelectShell, EditTextField, editSelectClassName } from "./edit-field-shell";

export interface LoadInformationEditPanelProps {
  form: UseFormReturn<EditLoadFormValues>;
  /** `FilesSection` slot — injected from the app layer (FSD: feature→feature ban). */
  filesSlot: ReactNode;
  /**
   * The load is frozen. Every field here is load-level — `PATCH /loads` and
   * `change-status` — which both locks refuse, so the whole panel goes
   * read-only. Files stay live: they are not part of the frozen record.
   */
  locked?: boolean;
  /** The load's company — the dispatcher / team picker offers only managers of it. */
  companyUuid?: string | null;
}

/**
 * "Dispatcher" in the compact shell: one control over the two slots
 * `dispatcher_uuid` / `assigned_team_uuid` (a person OR a team, BAC-384). Both
 * are subscribed here rather than through `FormField`, which only knows one
 * name; the schema keeps each a nullable uuid so there is no message to show.
 */
function ManagerEditField({
  form,
  disabled,
  companyUuid,
}: {
  form: UseFormReturn<EditLoadFormValues>;
  disabled?: boolean;
  companyUuid?: string | null;
}) {
  const dispatcher = useController({ control: form.control, name: "dispatcher_uuid" });
  const team = useController({ control: form.control, name: "assigned_team_uuid" });
  return (
    <EditSelectShell label="Dispatcher" className="flex-none">
      <ManagerSelect
        value={{ dispatcherUuid: dispatcher.field.value, teamUuid: team.field.value }}
        onChange={(next) => {
          dispatcher.field.onChange(next.dispatcherUuid);
          team.field.onChange(next.teamUuid);
        }}
        disabled={disabled}
        className={editSelectClassName}
        companyUuids={companyUuid ? [companyUuid] : null}
      />
    </EditSelectShell>
  );
}

/** Edit-mode sidebar (Figma 489:18470): load fields + Files categories. */
export function LoadInformationEditPanel({
  form,
  filesSlot,
  locked = false,
  companyUuid = null,
}: LoadInformationEditPanelProps) {
  return (
    <section className="flex flex-col gap-3 px-4 py-3">
      {/* No status control here: status moves only through the header actions
          (one forward step / cancel) outside edit mode — editing is for fields. */}
      <h2 className="text-lg leading-6 font-semibold text-label">Load Information</h2>
      <div className="border-t border-line" />

      <div className="flex flex-col gap-2">
        <EditTextField form={form} name="load_number" label="Load ID" disabled={locked} />
        <EditTextField form={form} name="commodity" label="Commodity" disabled={locked} />
        <EditTextField form={form} name="rate" label="Rate" inputMode="decimal" disabled={locked} />
        <EditTextField
          form={form}
          name="weight"
          label="Weight"
          inputMode="decimal"
          disabled={locked}
        />
        <FormField
          control={form.control}
          name="broker_uuid"
          render={({ field }) => (
            <FormItem className="space-y-0">
              <EditSelectShell label="Broker" className="flex-none">
                <FormControl>
                  <EntitySelect
                    entityType="broker"
                    value={field.value || null}
                    onChange={(uuid) => field.onChange(uuid ?? "")}
                    disabled={locked}
                    className={editSelectClassName}
                  />
                </FormControl>
              </EditSelectShell>
              <FormMessage />
            </FormItem>
          )}
        />
        <ManagerEditField form={form} disabled={locked} companyUuid={companyUuid} />
      </div>

      <div className="border-t border-line" />
      <h2 className="text-lg leading-6 font-semibold text-label">Files</h2>
      {filesSlot}
    </section>
  );
}
