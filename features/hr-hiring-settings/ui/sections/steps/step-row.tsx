"use client";

import { useId, type CSSProperties } from "react";
import { Controller, useFormContext, useFormState, useWatch } from "react-hook-form";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

import type { StepSetting } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import type { HiringPipelineSettingsFormValues } from "@/shared/schemas";
import { Switch } from "@/shared/ui/components/switch";
import { IconDotsVertical2, IconLock01 } from "@/shared/ui/icons";

import { useHiringSettingsPage } from "../../page-context";
import { StepChildRow } from "./step-child-row";
import { humanizeStepKey, insuranceLine, stepSecondaryLine } from "./step-lines";

/** The step whose switch is the same setting as `insurance.level` (guide 11 "Sync rule"). */
const INSURANCE_STEP_KEY = "insurance_notice";

type StepRowProps = {
  index: number;
  stepKey: string;
  read: StepSetting | undefined;
  /** Drag handle shown (`hiring_settings:update`). */
  canEdit: boolean;
  /** This step has somewhere it may move (`isStepMovable`). */
  movable: boolean;
  /** `summary.insurance_hire_contacts` — the insurance step's line. */
  insuranceHireContacts: number;
};

/**
 * One numbered step card (Figma 5764:91949): grip + number badge, label and grey
 * line, a lock for locked steps, a switch; parents list their checks nested
 * below. Sortable through the section's `DndContext` by its grip.
 */
export function StepRow({
  index,
  stepKey,
  read,
  canEdit,
  movable,
  insuranceHireContacts,
}: StepRowProps) {
  const { control, getValues, setValue } = useFormContext<HiringPipelineSettingsFormValues>();
  const { formLocked } = useHiringSettingsPage();
  const switchId = useId();
  const label = read?.label ?? humanizeStepKey(stepKey);
  const locked = Boolean(read?.locked);
  const isInsurance = stepKey === INSURANCE_STEP_KEY;

  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: stepKey,
    // The fieldset disables the grip while saving; the sensors must stop too.
    disabled: !movable || formLocked,
  });

  const children = useWatch({ control, name: `steps.${index}.children` }) ?? [];
  const [insuranceLevel, insuranceTrigger] = useWatch({
    control,
    name: ["insurance.level", "insurance.trigger"],
  });

  // Server 422s on the step itself (`steps[i]`, `.key`, `.order`); `.on` is the switch's own.
  const { errors } = useFormState({ control, name: `steps.${index}` });
  const stepErrors = errors.steps?.[index];
  const orderError =
    [stepErrors?.message, stepErrors?.key?.message, stepErrors?.order?.message]
      .filter(Boolean)
      .join(" ") || undefined;

  const line = isInsurance
    ? insuranceLine(insuranceLevel, insuranceTrigger, insuranceHireContacts)
    : stepSecondaryLine(read, children, stepKey);

  // Translate, not Transform: rows of different heights would otherwise squash.
  const style: CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    zIndex: isDragging ? 10 : undefined,
  };

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={cn(
        "relative flex flex-col overflow-hidden rounded-[14px] border border-line bg-surface",
        isDragging && "shadow-lg",
      )}
    >
      <Controller
        control={control}
        name={`steps.${index}.on`}
        render={({ field, fieldState }) => (
          <div className="flex flex-col gap-1 px-4 py-3">
            <div className="flex items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex shrink-0 items-center">
                  {canEdit ? (
                    <button
                      type="button"
                      ref={setActivatorNodeRef}
                      {...attributes}
                      {...listeners}
                      disabled={!movable}
                      aria-label={movable ? `Move ${label}` : `${label} can't be moved`}
                      className={cn(
                        "-mr-5 flex h-9 w-13 items-center rounded-l-full border border-line bg-surface-card px-2.5 text-label-tertiary outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        movable
                          ? "cursor-grab touch-none hover:text-label active:cursor-grabbing"
                          : "cursor-not-allowed",
                      )}
                    >
                      <IconDotsVertical2 aria-hidden className="size-4" />
                    </button>
                  ) : null}
                  <span className="relative flex size-9 items-center justify-center rounded-full border border-line bg-surface text-sm leading-[19px] font-semibold text-label tabular-nums">
                    {index + 1}
                  </span>
                </div>
                <div className="flex min-w-0 flex-col text-sm leading-5">
                  <label htmlFor={switchId} className="font-semibold text-label">
                    {label}
                  </label>
                  <p className="font-medium text-label-tertiary">{line}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                {locked ? (
                  <IconLock01
                    role="img"
                    aria-label="Locked"
                    className="size-4 text-label-tertiary"
                  />
                ) : null}
                <Switch
                  id={switchId}
                  ref={field.ref}
                  size="lg"
                  checked={locked ? true : field.value}
                  disabled={locked}
                  onBlur={field.onBlur}
                  onCheckedChange={(next) => {
                    field.onChange(next);
                    if (!isInsurance) return;
                    // One setting with insurance.level: off ↔ off, on → required unless optional.
                    const level = getValues("insurance.level");
                    const nextLevel = next ? (level === "off" ? "required" : level) : "off";
                    if (nextLevel !== level) {
                      setValue("insurance.level", nextLevel, {
                        shouldDirty: true,
                        shouldValidate: true,
                      });
                    }
                  }}
                />
              </div>
            </div>
            {fieldState.error?.message ? (
              <p className="text-xs leading-[18px] text-accent-red">{fieldState.error.message}</p>
            ) : null}
            {orderError ? (
              <p className="text-xs leading-[18px] text-accent-red">{orderError}</p>
            ) : null}
          </div>
        )}
      />
      {children.length > 0 ? (
        <div className="relative ml-16.5">
          {/* From the badge down to the first elbow. */}
          <span aria-hidden className="absolute -top-3.5 left-0 h-3.5 border-l border-line" />
          <ul aria-label={`${label} checks`} className="flex flex-col">
            {children.map((child, childIndex) => (
              <StepChildRow
                key={child.key}
                stepIndex={index}
                childIndex={childIndex}
                childKey={child.key}
                read={read?.children?.find((c) => c.key === child.key)}
                isLast={childIndex === children.length - 1}
              />
            ))}
          </ul>
        </div>
      ) : null}
    </li>
  );
}
