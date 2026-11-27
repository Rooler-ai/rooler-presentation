"use client";

import { useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  EditFieldRow,
  EditSelectField,
  EditSwitchField,
  EditTextareaField,
  EditTextField,
  FormModal,
  FormModalFooter,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { ptiStepSchema, type PtiStepFormValues } from "../model/pti-step-schema";
import {
  APPLIES_TO_OPTIONS,
  PHOTO_CAPABLE_RESPONSE_TYPES,
  RESPONSE_TYPE_OPTIONS,
} from "../model/labels";
import type { DraftStep } from "../model/builder-state";
import { InstructionImageField } from "./instruction-image-field";

const FORM_ID = "pti-step-editor-form";

export interface StepEditorDialogProps {
  open: boolean;
  /** The step being edited; null closes the dialog. */
  step: DraftStep | null;
  /** `null` while the template hasn't been saved yet (no uuid to upload against). */
  templateUuid: string | null;
  onClose: () => void;
  onSave: (values: PtiStepFormValues) => void;
}

function toFormValues(step: DraftStep): PtiStepFormValues {
  return {
    label: step.label,
    description: step.description,
    applies_to: step.applies_to,
    response_type: step.response_type,
    is_required: step.is_required,
    min_photos: step.min_photos,
    max_photos: step.max_photos,
    example_image_urls: step.example_image_urls,
  };
}

/**
 * "Add steps" / "Edit step" (Figma 6524:126138), on the shared `FormModal`
 * chrome.
 */
export function StepEditorDialog({
  open,
  step,
  templateUuid,
  onClose,
  onSave,
}: StepEditorDialogProps) {
  const form = useForm<PtiStepFormValues>({
    resolver: zodResolver(ptiStepSchema) as unknown as Resolver<PtiStepFormValues>,
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  useEffect(() => {
    if (step) form.reset(toFormValues(step));
  }, [step, form]);

  const isEditing = Boolean(step && step.label);
  const responseType = form.watch("response_type");
  const showPhotoFields = PHOTO_CAPABLE_RESPONSE_TYPES.includes(responseType);

  // A step that stops collecting photos (e.g. switched to "text") drops
  // whatever min/max it had — the API has nothing to apply them to, and a
  // stale count would ride along in the next save unnoticed.
  useEffect(() => {
    if (showPhotoFields) return;
    form.setValue("min_photos", 0);
    form.setValue("max_photos", 0);
  }, [showPhotoFields, form]);

  const onSubmit = (values: PtiStepFormValues) => {
    onSave(values);
    onClose();
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => (!next ? onClose() : undefined)}
      title={isEditing ? "Edit step" : "Add step"}
      footer={
        <FormModalFooter
          formId={FORM_ID}
          onCancel={onClose}
          submitLabel={isEditing ? "Save step" : "Add step"}
        />
      }
    >
      <Form {...form}>
        <form id={FORM_ID} onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-2">
          <EditTextField
            control={form.control}
            name="label"
            label="Label"
            required
            placeholder="Check tire pressure"
          />
          <EditTextareaField control={form.control} name="description" label="Description" />

          <EditFieldRow className="gap-2">
            <EditSelectField
              control={form.control}
              name="applies_to"
              label="Applies to"
              options={APPLIES_TO_OPTIONS.map(([value, label]) => ({ value, label }))}
            />
            <EditSelectField
              control={form.control}
              name="response_type"
              label="Response type"
              options={RESPONSE_TYPE_OPTIONS.map(([value, label]) => ({ value, label }))}
            />
          </EditFieldRow>

          {showPhotoFields ? (
            <EditFieldRow className="gap-2">
              <EditTextField
                control={form.control}
                name="max_photos"
                label="Max Photos"
                inputMode="numeric"
                sanitize={(raw) => raw.replace(/\D/g, "")}
              />
              <EditTextField
                control={form.control}
                name="min_photos"
                label="Min Photos"
                inputMode="numeric"
                sanitize={(raw) => raw.replace(/\D/g, "")}
              />
            </EditFieldRow>
          ) : null}

          <InstructionImageField
            imageUrl={(form.watch("example_image_urls") ?? [])[0] ?? null}
            onChange={(url) =>
              form.setValue("example_image_urls", url ? [url] : [], { shouldDirty: true })
            }
            templateUuid={templateUuid}
          />

          <EditSwitchField
            control={form.control}
            name="is_required"
            label="Required"
            description="Driver must complete this step to submit."
          />
        </form>
      </Form>
    </FormModal>
  );
}
