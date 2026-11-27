"use client";

import { useId } from "react";
import { Controller, useFormContext, useFormState } from "react-hook-form";

import type { StepSetting } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import type { HiringPipelineSettingsFormValues } from "@/shared/schemas";
import { Switch } from "@/shared/ui/components/switch";
import { IconLock01 } from "@/shared/ui/icons";

import { childSecondaryLine, humanizeStepKey } from "./step-lines";

type StepChildRowProps = {
  stepIndex: number;
  childIndex: number;
  childKey: string;
  read: StepSetting | undefined;
  isLast: boolean;
};

/**
 * One nested check of a parent step (Screening › MVR, CDL verification › CDL review —
 * Figma 5764:92005): an elbow from the parent's badge, a card open on the right,
 * the label + grey line, a lock and a switch. Locked → disabled and on.
 */
export function StepChildRow({ stepIndex, childIndex, childKey, read, isLast }: StepChildRowProps) {
  const { control } = useFormContext<HiringPipelineSettingsFormValues>();
  const switchId = useId();
  const label = read?.label ?? humanizeStepKey(childKey);
  const line = childSecondaryLine(read, childKey);
  const locked = Boolean(read?.locked);
  // Server 422s on the check itself (`steps[i].children[j]`, `.key`); `.on` is the switch's own.
  const { errors } = useFormState({ control, name: `steps.${stepIndex}.children.${childIndex}` });
  const childErrors = errors.steps?.[stepIndex]?.children?.[childIndex];
  const childError =
    [childErrors?.message, childErrors?.key?.message].filter(Boolean).join(" ") || undefined;

  return (
    <li className={cn("relative pl-4", childIndex > 0 && "-mt-px", isLast && "-mb-px")}>
      {/* The tree: a straight line past every child but the last, an elbow into each. */}
      {isLast ? null : (
        <span aria-hidden className="absolute inset-y-0 left-0 border-l border-line" />
      )}
      <span
        aria-hidden
        className="absolute top-0 left-0 h-[calc(50%+1px)] w-4 rounded-bl-xl border-b border-l border-line"
      />
      <Controller
        control={control}
        name={`steps.${stepIndex}.children.${childIndex}.on`}
        render={({ field, fieldState }) => (
          <div className="-mr-px flex flex-col gap-1 rounded-l-2xl border border-line py-3 pr-4 pl-3">
            <div className="flex items-center justify-between gap-4">
              <div className="flex min-w-0 flex-col text-sm leading-5">
                <label htmlFor={switchId} className="font-semibold text-label">
                  {label}
                </label>
                {line ? <p className="font-medium text-label-tertiary">{line}</p> : null}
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
                  onCheckedChange={(next) => field.onChange(next)}
                  onBlur={field.onBlur}
                />
              </div>
            </div>
            {fieldState.error?.message ? (
              <p className="text-xs leading-[18px] text-accent-red">{fieldState.error.message}</p>
            ) : null}
            {childError ? (
              <p className="text-xs leading-[18px] text-accent-red">{childError}</p>
            ) : null}
          </div>
        )}
      />
    </li>
  );
}
