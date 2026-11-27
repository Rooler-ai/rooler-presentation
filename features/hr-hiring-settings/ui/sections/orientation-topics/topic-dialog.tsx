"use client";

import { useEffect, type FormEvent } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { OrientationTopicSetting } from "@/shared/api/generated/models";
import {
  ORIENTATION_TOPIC_ENDORSEMENTS,
  orientationTopicFormSchema,
  type OrientationTopicFormValues,
} from "@/shared/schemas";
import { EditTextField, FormModal, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Form, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";
import { Switch } from "@/shared/ui/components/switch";

import {
  useAddOrientationTopicMutation,
  useUpdateOrientationTopicMutation,
} from "../../../hooks/use-orientation-topics";
import {
  emptyTopicForm,
  ENDORSEMENT_LABELS,
  topicFailureMessage,
  topicFormToCreate,
  topicFormToUpdate,
  topicToForm,
} from "../../../lib/orientation-topics";
import { readSettingsSaveFailure } from "../../../lib/server-errors";
import type { HiringPositionType } from "../../../model/types";

const FORM_ID = "hiring-orientation-topic-form";
const ROOT_ERROR = "root.server" as const;

/** A 422 (validation) goes on the dialog's root line instead of a toast. */
const isValidationFailure = (error: unknown) =>
  readSettingsSaveFailure(error)?.kind === "validation";

/**
 * Add / Edit an orientation topic — saved immediately (each change is a settings
 * version). The key is derived from the label on add; Edit PATCHes only the
 * changed fields. `onSaved` hands the new version to the page form.
 */
export function TopicDialog({
  open,
  topic,
  positionType,
  existingKeys,
  onSavedVersion,
  onOpenChange,
}: {
  open: boolean;
  /** `null` = add. */
  topic: OrientationTopicSetting | null;
  positionType: HiringPositionType;
  existingKeys: readonly string[];
  onSavedVersion: (version: number | null | undefined) => void;
  onOpenChange: (open: boolean) => void;
}) {
  const options = {
    handlesError: isValidationFailure,
    onSaved: (read: { version?: number | null }) => onSavedVersion(read.version),
  };
  const add = useAddOrientationTopicMutation(positionType, options);
  const update = useUpdateOrientationTopicMutation(positionType, options);
  const isPending = add.isPending || update.isPending;

  const form = useForm<OrientationTopicFormValues>({
    resolver: zodResolver(
      orientationTopicFormSchema,
    ) as unknown as Resolver<OrientationTopicFormValues>,
    defaultValues: emptyTopicForm(),
  });

  useEffect(() => {
    if (!open) return;
    form.reset(topic ? topicToForm(topic) : emptyTopicForm());
  }, [open, topic, form]);

  const onFailure = (error: unknown) => {
    if (!isValidationFailure(error)) return;
    form.setError(ROOT_ERROR, {
      type: "server",
      message: topicFailureMessage(error, "Could not save the topic."),
    });
  };

  const onValid = (values: OrientationTopicFormValues) => {
    form.clearErrors(ROOT_ERROR);
    if (!topic) {
      add.mutate(topicFormToCreate(values, existingKeys), {
        onSuccess: () => {
          showSuccessToast(`Added ${values.label.trim()}.`);
          onOpenChange(false);
        },
        onError: onFailure,
      });
      return;
    }
    const body = topicFormToUpdate(values, topic);
    if (Object.keys(body).length === 0) {
      onOpenChange(false);
      return;
    }
    update.mutate(
      { key: topic.key, body },
      {
        onSuccess: () => {
          showSuccessToast(`Saved ${values.label.trim()}.`);
          onOpenChange(false);
        },
        onError: onFailure,
      },
    );
  };

  // Portaled, but React still bubbles the submit to the page's settings form.
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.stopPropagation();
    void form.handleSubmit(onValid)(event);
  };

  const rootError = form.formState.errors.root?.server?.message;

  const footer = (
    <>
      <Button
        type="button"
        variant="outline"
        className="h-9 rounded-[10px]"
        onClick={() => onOpenChange(false)}
        disabled={isPending}
      >
        Cancel
      </Button>
      <Button type="submit" form={FORM_ID} className="h-9 rounded-[10px]" disabled={isPending}>
        {isPending ? <Spinner className="size-4" /> : null}
        {topic ? "Save topic" : "Add topic"}
      </Button>
    </>
  );

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title={topic ? "Edit orientation topic" : "Add orientation topic"}
      footer={footer}
      keepOnOutsidePress
    >
      <Form {...form}>
        <form id={FORM_ID} onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
          <EditTextField control={form.control} name="label" label="Topic" required />
          <FormField
            control={form.control}
            name="required"
            render={({ field }) => (
              <FormItem className="flex items-center justify-between gap-4 py-1">
                <div className="flex flex-col gap-0.5">
                  <span className="text-sm/5 font-medium text-label">Required</span>
                  <span className="text-xs/[18px] text-label-secondary">
                    The orientation can’t be recorded as complete without it.
                  </span>
                </div>
                <Switch
                  size="lg"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  onBlur={field.onBlur}
                  aria-label="Required"
                />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="requires_endorsement"
            render={({ field }) => {
              const selected = field.value;
              const toggle = (value: (typeof selected)[number], checked: boolean) =>
                field.onChange(
                  checked
                    ? ORIENTATION_TOPIC_ENDORSEMENTS.filter(
                        (item) => item === value || selected.includes(item),
                      )
                    : selected.filter((item) => item !== value),
                );
              return (
                <FormItem className="flex flex-col gap-2">
                  <fieldset className="flex flex-col gap-2">
                    <legend className="mb-1 text-sm/5 font-semibold text-label">
                      Only for drivers with
                    </legend>
                    <p className="text-xs/[18px] text-label-secondary">
                      Leave all unticked to cover it with every driver. Ticked: only drivers whose
                      CDL has one of these endorsements.
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {ORIENTATION_TOPIC_ENDORSEMENTS.map((value) => (
                        <label
                          key={value}
                          className="flex cursor-pointer items-center gap-2.5 text-sm/5 font-medium text-label"
                        >
                          <Checkbox
                            checked={selected.includes(value)}
                            onCheckedChange={(checked) => toggle(value, checked === true)}
                            onBlur={field.onBlur}
                          />
                          {ENDORSEMENT_LABELS[value]}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <FormMessage />
                </FormItem>
              );
            }}
          />
          {rootError ? (
            <p role="alert" className="text-sm/5 text-accent-red">
              {rootError}
            </p>
          ) : null}
        </form>
      </Form>
    </FormModal>
  );
}
