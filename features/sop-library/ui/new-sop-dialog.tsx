"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";

import { useDepartmentOptionsQuery } from "@/entities/department";
import { SOP_CATEGORY_OPTIONS, sopHref, useSopsListQuery } from "@/entities/sop";
import {
  EditSelectField,
  EditSwitchField,
  EditTextField,
  FormModal,
  FormModalFooter,
  showApiErrorToast,
  showSuccessToast,
  useScopedRouter,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useCreateSopMutation } from "../hooks/use-sop-mutations";
import { sopWriteErrorTarget } from "../lib/sop-write-error";
import {
  NO_COPY_SOURCE,
  createSopFormDefaults,
  createSopFormSchema,
  createSopFormToBody,
  type CreateSopFormValues,
  type SopCopySource,
} from "../model/sop-forms";

const FORM_ID = "new-sop-form";

const digitsOnly = (raw: string) => raw.replace(/\D/g, "");

export interface NewSopDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Start as a copy of this SOP ("Copy to a new SOP" on a retired one). */
  copyFrom?: SopCopySource | null;
}

/**
 * "New SOP": the owning department, title, category, how often it is
 * reviewed (12 months unless changed), whether the department's members may
 * edit drafts, and optionally another SOP to start from (its current
 * version; the copy is independent from then on). Saved, the SOP's page
 * opens. Mount it only while open, so each opening starts blank.
 */
export function NewSopDialog({ open, onOpenChange, copyFrom }: NewSopDialogProps) {
  const router = useScopedRouter();
  const create = useCreateSopMutation();
  const pending = create.isPending;
  const [formError, setFormError] = useState<string | null>(null);
  const { options: departments, isLoading: departmentsLoading } = useDepartmentOptionsQuery();
  const library = useSopsListQuery();

  const form = useForm<CreateSopFormValues>({
    resolver: zodResolver(createSopFormSchema),
    defaultValues: createSopFormDefaults(copyFrom),
  });

  const departmentOptions = useMemo(
    () => departments.map((d) => ({ value: d.uuid, label: d.name })),
    [departments],
  );
  const copyOptions = useMemo(() => {
    const rows = library.rows.map((sop) => ({ value: sop.uuid, label: sop.title }));
    // A copy's source may be past the first page (or retired and filtered): keep it pickable.
    if (copyFrom && !rows.some((row) => row.value === copyFrom.uuid)) {
      rows.unshift({ value: copyFrom.uuid, label: copyFrom.title });
    }
    return [{ value: NO_COPY_SOURCE, label: "Start blank" }, ...rows];
  }, [library.rows, copyFrom]);

  const onError = (error: unknown) => {
    const target = sopWriteErrorTarget(error, { hasDepartmentField: true });
    if (target.kind === "field") {
      form.setError(target.field, { type: "server", message: target.message });
    } else if (target.kind === "form") {
      setFormError(target.message);
    } else {
      showApiErrorToast(error, "Couldn't start the SOP.");
    }
  };

  const onSubmit = form.handleSubmit((values) => {
    setFormError(null);
    create.mutate(createSopFormToBody(values), {
      onSuccess: (sop) => {
        showSuccessToast(`“${sop.title}” started.`);
        onOpenChange(false);
        router.push(sopHref(sop.uuid));
      },
      onError,
    });
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title={copyFrom ? "Copy to a new SOP" : "New SOP"}
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={FORM_ID}
          onCancel={() => onOpenChange(false)}
          submitLabel={copyFrom ? "Copy" : "Create"}
          pendingLabel={copyFrom ? "Copying…" : "Creating…"}
          isPending={pending}
        />
      }
    >
      <Form {...form}>
        <form
          id={FORM_ID}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void onSubmit();
          }}
          className="flex flex-col gap-2"
        >
          <EditSelectField
            control={form.control}
            name="department_uuid"
            label={departmentsLoading ? "Department (loading…)" : "Department"}
            options={departmentOptions}
            required
            disabled={pending}
          />
          <EditTextField
            control={form.control}
            name="title"
            label="Title"
            required
            disabled={pending}
          />
          <EditSelectField
            control={form.control}
            name="category"
            label="Category"
            options={SOP_CATEGORY_OPTIONS}
            required
            disabled={pending}
          />
          <EditTextField
            control={form.control}
            name="review_every_months"
            label="Review every (months)"
            inputMode="numeric"
            sanitize={digitsOnly}
            required
            disabled={pending}
          />
          <EditSwitchField
            control={form.control}
            name="members_can_edit"
            label="Members can edit"
            description="Department members may edit drafts; the manager publishes."
            disabled={pending}
          />
          <EditSelectField
            control={form.control}
            name="copy_from_sop_uuid"
            label="Copy from"
            options={copyOptions}
            disabled={pending || Boolean(copyFrom)}
          />
          {formError ? (
            <p role="alert" className="px-1 text-sm text-accent-red">
              {formError}
            </p>
          ) : null}
        </form>
      </Form>
    </FormModal>
  );
}
