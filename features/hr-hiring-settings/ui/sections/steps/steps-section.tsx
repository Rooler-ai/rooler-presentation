"use client";

import { useCallback, useId, useMemo, useRef } from "react";
import { Controller, useFieldArray, useFormContext, useFormState } from "react-hook-form";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { restrictToParentElement, restrictToVerticalAxis } from "@dnd-kit/modifiers";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";

import { HIRING_STAGE_LABEL, OPEN_HIRING_STAGES } from "@/entities/hr-pipeline";
import type { HiringPipelineSettingsFormValues } from "@/shared/schemas";
import { Switch } from "@/shared/ui/components/switch";
import {
  FormFieldset,
  SettingRow,
  SettingsNumberInput,
  SettingsSection,
} from "@/shared/ui/settings-page";

import { DEFAULT_STAGE_TIME_LIMITS } from "../../../model/constants";
import { useHiringSettingsPage } from "../../page-context";
import { canMoveStep, groupStepsByStage, isStepMovable } from "./step-lines";
import { StepRow } from "./step-row";

type OpenStage = (typeof OPEN_HIRING_STAGES)[number];

type FlagKey = "sequential" | "auto_advance";

const FLAGS: readonly { key: FlagKey; label: string; description: string }[] = [
  {
    key: "sequential",
    label: "Enforce sequential order",
    description: "A step can only start after the one before it is done.",
  },
  {
    key: "auto_advance",
    label: "Auto-advance candidates",
    description:
      "Move candidates to the next stage as soon as every required step in the current one is done. Never moves past a check the AI marked Needs review.",
  },
];

function FlagRow({ flag }: { flag: (typeof FLAGS)[number] }) {
  const { control } = useFormContext<HiringPipelineSettingsFormValues>();
  const id = useId();
  return (
    <Controller
      control={control}
      name={`flags.${flag.key}`}
      render={({ field, fieldState }) => (
        <SettingRow
          label={flag.label}
          description={flag.description}
          htmlFor={id}
          error={fieldState.error?.message}
          control={
            <Switch
              id={id}
              ref={field.ref}
              size="lg"
              checked={field.value}
              onCheckedChange={(next) => field.onChange(next)}
              onBlur={field.onBlur}
            />
          }
        />
      )}
    />
  );
}

/**
 * A stage's header over its steps: the stage name and how long a card may stay
 * in it (`stage_time_limits.<stage>`) — a days box, or "No limit" with the
 * switch off. Turning the limit back on restores the last number (the position
 * type's default if there was none).
 */
function StageHeader({ stage, empty }: { stage: OpenStage; empty: boolean }) {
  const { control } = useFormContext<HiringPipelineSettingsFormValues>();
  const { positionType } = useHiringSettingsPage();
  const switchId = useId();
  const label = HIRING_STAGE_LABEL[stage];
  const lastDays = useRef<number | null>(null);
  return (
    <Controller
      control={control}
      name={`stage_time_limits.${stage}`}
      render={({ field, fieldState }) => {
        const on = field.value !== null;
        if (on && Number.isFinite(field.value)) lastDays.current = field.value;
        return (
          <div className="flex flex-col gap-1 px-3 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <div className="flex min-w-0 flex-col">
                <h3 className="text-sm leading-5 font-semibold text-label">{label}</h3>
                {empty ? (
                  <p className="text-xs leading-[18px] text-label-tertiary">
                    No steps — a card waits here until it is moved on.
                  </p>
                ) : null}
              </div>
              <div className="flex shrink-0 items-center gap-3 text-sm text-label-secondary">
                <label htmlFor={switchId}>Time limit</label>
                {on ? (
                  <SettingsNumberInput
                    ref={field.ref}
                    value={field.value ?? Number.NaN}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    suffix="days"
                    invalid={Boolean(fieldState.error)}
                    aria-label={`${label} time limit in days`}
                  />
                ) : (
                  <span className="text-label-tertiary">No limit</span>
                )}
                <Switch
                  id={switchId}
                  checked={on}
                  aria-label={`${label} has a time limit`}
                  onCheckedChange={(next) =>
                    field.onChange(
                      next
                        ? (lastDays.current ?? DEFAULT_STAGE_TIME_LIMITS[positionType][stage] ?? 1)
                        : null,
                    )
                  }
                />
              </div>
            </div>
            {fieldState.error?.message ? (
              <p className="text-xs leading-[18px] text-accent-red">{fieldState.error.message}</p>
            ) : null}
          </div>
        );
      }}
    />
  );
}

/**
 * Steps — the two pipeline flags and the numbered steps with their locks and
 * nested checks (Figma 5764:91522). Form: `flags.sequential`, `flags.auto_advance`,
 * `steps`, `stage_time_limits`. The steps sit under their board stage's header
 * (each step's `stage` from the read; Lead has a header for its limit alone,
 * Hired none), numbered across the whole list. Steps reorder by their grip
 * (pointer or keyboard: focus the grip, Space, arrows, Space) within their own
 * stage, as the backend allows: the always-first steps stay in the first two
 * places, everything else (federal steps too) moves. The insurance step switch
 * keeps `insurance.level` in sync (guide 11 "Sync rule").
 */
export function StepsSection() {
  const { control } = useFormContext<HiringPipelineSettingsFormValues>();
  const { settings, canEdit } = useHiringSettingsPage();
  const { fields, move } = useFieldArray({ control, name: "steps", keyName: "fieldId" });
  const { errors } = useFormState({ control, name: "steps" });

  const readByKey = useMemo(
    () => new Map((settings.steps ?? []).map((step) => [step.key, step])),
    [settings.steps],
  );
  const alwaysFirst = useMemo(
    () => fields.map((field) => Boolean(readByKey.get(field.key)?.always_first)),
    [fields, readByKey],
  );
  const ids = useMemo(() => fields.map((field) => field.key), [fields]);
  const stages = useMemo(
    () => fields.map((field) => readByKey.get(field.key)?.stage),
    [fields, readByKey],
  );
  const groups = useMemo(() => groupStepsByStage(stages, OPEN_HIRING_STAGES), [stages]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = useCallback(
    ({ active, over }: DragEndEvent) => {
      if (!over) return;
      const from = ids.indexOf(String(active.id));
      const to = ids.indexOf(String(over.id));
      if (canMoveStep(alwaysFirst, from, to, stages)) move(from, to);
    },
    [alwaysFirst, ids, move, stages],
  );

  // A whole-array error ("Drug test is locked … and can't be removed").
  const listError = errors.steps?.root?.message ?? errors.steps?.message;

  return (
    <FormFieldset className="gap-2.5 divide-y-0">
      <SettingsSection
        id="hiring-steps"
        title="Steps"
        description="Set the steps every candidate goes through and the rules each check uses."
      >
        {FLAGS.map((flag) => (
          <FlagRow key={flag.key} flag={flag} />
        ))}
      </SettingsSection>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        modifiers={[restrictToVerticalAxis, restrictToParentElement]}
        onDragEnd={handleDragEnd}
      >
        {groups.map((group) => (
          <section
            key={group.stage}
            aria-label={`${HIRING_STAGE_LABEL[group.stage]} stage`}
            className="flex flex-col gap-1"
          >
            <StageHeader stage={group.stage} empty={group.indexes.length === 0} />
            {group.indexes.length > 0 ? (
              // One sortable list per stage: a step drags within its own stage.
              <SortableContext
                items={group.indexes.map((index) => ids[index] ?? "")}
                strategy={verticalListSortingStrategy}
              >
                <ol
                  aria-label={`${HIRING_STAGE_LABEL[group.stage]} steps`}
                  className="flex flex-col gap-1"
                >
                  {group.indexes.map((index) => {
                    const field = fields[index];
                    if (!field) return null;
                    return (
                      <StepRow
                        key={field.fieldId}
                        index={index}
                        stepKey={field.key}
                        read={readByKey.get(field.key)}
                        canEdit={canEdit}
                        movable={isStepMovable(alwaysFirst, index, stages)}
                        insuranceHireContacts={settings.summary?.insurance_hire_contacts ?? 0}
                      />
                    );
                  })}
                </ol>
              </SortableContext>
            ) : null}
          </section>
        ))}
      </DndContext>
      {fields.length === 0 ? (
        <p className="px-3 text-sm text-label-secondary">This position type has no steps.</p>
      ) : null}

      {listError ? (
        <p className="px-3 text-xs leading-[18px] text-accent-red">{listError}</p>
      ) : null}
    </FormFieldset>
  );
}
