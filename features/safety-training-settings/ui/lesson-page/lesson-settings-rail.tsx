"use client";

import { Controller, useWatch } from "react-hook-form";

import type { LessonRead } from "@/shared/api/generated/models";
import { ChipsInput } from "@/shared/ui";
import { Input } from "@/shared/ui/components/input";
import { Switch } from "@/shared/ui/components/switch";
import { Textarea } from "@/shared/ui/components/textarea";
import {
  FormFieldset,
  SettingRow,
  SettingsNumberInput,
  SettingsSection,
} from "@/shared/ui/settings-page";

import { useFormContextTyped } from "../lesson-form-context";

/**
 * The lesson's settings, in the rail: title, description, topics, pass mark,
 * minutes and the in-use switch — the settings-page rows, so they read like
 * every other Administration page. The material has the main column.
 */
export function LessonSettingsRail({
  lesson,
  locked,
  formId,
}: {
  lesson: LessonRead;
  locked: boolean;
  formId: string;
}) {
  const form = useFormContextTyped();
  const { errors } = form.formState;
  const active = useWatch({ control: form.control, name: "active" });
  const activeRules = lesson.active_rules ?? 0;

  return (
    <div className="bg-surface p-3">
      <SettingsSection
        id="lesson-settings"
        title="Lesson settings"
        description={
          lesson.starter ? "From Rooler's starter catalog; everything here can change." : undefined
        }
      >
        <FormFieldset>
          <SettingRow label="Title" htmlFor={`${formId}-title`} error={errors.title?.message}>
            <Input
              id={`${formId}-title`}
              aria-invalid={Boolean(errors.title)}
              {...form.register("title")}
            />
          </SettingRow>
          <SettingRow
            label="Description"
            description="Optional. What the lesson covers, for the office."
            htmlFor={`${formId}-description`}
            error={errors.description?.message}
          >
            <Textarea
              id={`${formId}-description`}
              className="min-h-16"
              {...form.register("description")}
            />
          </SettingRow>
          <SettingRow
            label="Topics"
            description="Short keys like speeding or hos, to find the lesson by. Type one and press Enter."
          >
            <Controller
              control={form.control}
              name="topicKeys"
              render={({ field }) => (
                <ChipsInput
                  tags={field.value.map((text) => ({ id: text, text }))}
                  onChange={(tags) => field.onChange(tags.map((tag) => tag.text))}
                  placeholder="Add a topic"
                  disabled={locked}
                />
              )}
            />
          </SettingRow>
          <SettingRow
            label="Pass mark"
            description="The quiz score a driver needs."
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
                    disabled={locked}
                  />
                )}
              />
            }
          />
          <SettingRow
            label="Minutes"
            description="About how long it takes. Shown to the driver."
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
                    disabled={locked}
                  />
                )}
              />
            }
          />
          <SettingRow
            label="In use"
            description="Turned off, the lesson can't be assigned."
            htmlFor={`${formId}-active`}
            warning={
              lesson.active && !active
                ? activeRules > 0
                  ? `Turning this lesson off also switches off its ${activeRules === 1 ? "rule" : `${activeRules} rules`} that are on.`
                  : "Turning this lesson off also switches off its rules."
                : undefined
            }
            control={
              <Controller
                control={form.control}
                name="active"
                render={({ field }) => (
                  <Switch
                    id={`${formId}-active`}
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    disabled={locked}
                  />
                )}
              />
            }
          />
        </FormFieldset>
      </SettingsSection>
    </div>
  );
}
