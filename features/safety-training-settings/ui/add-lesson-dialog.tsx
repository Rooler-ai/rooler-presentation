"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useId } from "react";
import { Controller, useForm, type Resolver } from "react-hook-form";

import type { LessonRead } from "@/shared/api/generated/models";
import { getApiErrorMessage, httpStatusOf } from "@/shared/lib";
import {
  TRAINING_LESSON_DEFAULT_PASS_MARK,
  trainingLessonCreateFormSchema,
  type TrainingLessonCreateFormValues,
} from "@/shared/schemas";
import { FormModal, FormModalFooter, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Input } from "@/shared/ui/components/input";
import { SettingRow, SettingsNumberInput } from "@/shared/ui/settings-page";

import { useCreateTrainingLesson } from "../hooks/use-training-lessons";
import { createFormToBody } from "../model/lessons";

type Values = TrainingLessonCreateFormValues;

const EMPTY: Values = { title: "", passMark: TRAINING_LESSON_DEFAULT_PASS_MARK, minutes: null };

/**
 * "Add lesson" (`POST /settings/safety/training-lessons`): the title, pass mark
 * and minutes. A taken title (409) shows on the title field. On success the
 * caller opens the new lesson's editor to add its material.
 */
export function AddLessonDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (lesson: LessonRead) => void;
}) {
  const formId = useId();
  const create = useCreateTrainingLesson();
  const form = useForm<Values>({
    resolver: zodResolver(trainingLessonCreateFormSchema) as unknown as Resolver<Values>,
    defaultValues: EMPTY,
    mode: "onTouched",
  });
  const { errors } = form.formState;

  useEffect(() => {
    if (open) form.reset(EMPTY);
  }, [open, form]);

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const lesson = await create.mutateAsync(createFormToBody(values));
      showSuccessToast(`${lesson.title} added. Add its material next.`);
      onOpenChange(false);
      onCreated(lesson);
    } catch (error) {
      const status = httpStatusOf(error);
      if (status === 409 || status === 422) {
        // "There's already a lesson named …" / "Name the lesson."
        form.setError(
          "title",
          { type: "server", message: getApiErrorMessage(error, "Check the title.") },
          { shouldFocus: true },
        );
        return;
      }
      showApiErrorToast(error, "Couldn't add the lesson.");
    }
  });

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title="Add lesson"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => onOpenChange(false)}
          submitLabel="Add lesson"
          pendingLabel="Adding…"
          isPending={create.isPending}
        />
      }
    >
      <form id={formId} onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${formId}-title`} className="text-sm font-medium text-label">
            Title
          </label>
          <Input
            id={`${formId}-title`}
            placeholder="e.g. Fatigue"
            aria-invalid={Boolean(errors.title)}
            {...form.register("title")}
          />
          {errors.title?.message ? (
            <p className="text-xs text-accent-red">{errors.title.message}</p>
          ) : null}
        </div>
        <SettingRow
          label="Pass mark"
          description="The quiz score a driver needs to pass."
          htmlFor={`${formId}-pass`}
          error={errors.passMark?.message}
          control={
            <Controller
              control={form.control}
              name="passMark"
              render={({ field, fieldState }) => (
                <SettingsNumberInput
                  id={`${formId}-pass`}
                  ref={field.ref}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  suffix="%"
                  invalid={Boolean(fieldState.error)}
                />
              )}
            />
          }
        />
        <SettingRow
          label="Minutes"
          description="About how long the lesson takes. Optional."
          htmlFor={`${formId}-minutes`}
          error={errors.minutes?.message}
          control={
            <Controller
              control={form.control}
              name="minutes"
              render={({ field, fieldState }) => (
                <SettingsNumberInput
                  id={`${formId}-minutes`}
                  ref={field.ref}
                  value={field.value ?? Number.NaN}
                  onChange={(next) => field.onChange(Number.isNaN(next) ? null : next)}
                  onBlur={field.onBlur}
                  suffix="min"
                  invalid={Boolean(fieldState.error)}
                />
              )}
            />
          }
        />
      </form>
    </FormModal>
  );
}
