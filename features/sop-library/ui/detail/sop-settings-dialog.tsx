"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";

import { useDepartmentOptionsQuery } from "@/entities/department";
import {
  SOP_CATEGORY_OPTIONS,
  SOP_REGULATORY_KINDS,
  SOP_REGULATORY_KIND_LABELS,
  useUpdateSopMutation,
  type SopDetail,
} from "@/entities/sop";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  EditSelectField,
  EditSwitchField,
  EditTextField,
  FormModal,
  FormModalFooter,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { sopWriteErrorTarget } from "../../lib/sop-write-error";
import {
  sopSettingsFormDefaults,
  sopSettingsFormSchema,
  sopSettingsFormToBody,
  type SopSettingsFormValues,
} from "../../model/sop-forms";

const FORM_ID = "sop-settings-form";

const digitsOnly = (raw: string) => raw.replace(/\D/g, "");

const REGULATORY_KIND_OPTIONS = SOP_REGULATORY_KINDS.map((value) => ({
  value,
  label: SOP_REGULATORY_KIND_LABELS[value],
}));

/**
 * An SOP's settings (`PATCH /core/sops/{uuid}`): title, category, review
 * cadence, whether members edit drafts — and the owning department, offered
 * only with `sop:publish` (the backend refuses anyone else); whether it is
 * the drug and alcohol policy materials (49 CFR 382.601), offered to the
 * people who publish this SOP (`can_publish`). Only changed fields are sent;
 * the backend's 422 / 409 are said in the dialog as sent. Mount it only
 * while open.
 */
export function SopSettingsDialog({
  sop,
  open,
  onOpenChange,
}: {
  sop: SopDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const update = useUpdateSopMutation();
  const pending = update.isPending;
  const canMove = useCan(PERMISSIONS.SOP_PUBLISH);
  const canSetRegulatoryKind = sop.can_publish;
  const [formError, setFormError] = useState<string | null>(null);
  const { options: departments } = useDepartmentOptionsQuery();

  const form = useForm<SopSettingsFormValues>({
    resolver: zodResolver(sopSettingsFormSchema),
    defaultValues: sopSettingsFormDefaults(sop),
  });

  const departmentOptions = useMemo(() => {
    const rows = departments.map((d) => ({ value: d.uuid, label: d.name }));
    // The owner stays listed even when inactive.
    if (!rows.some((row) => row.value === sop.department.uuid)) {
      rows.unshift({ value: sop.department.uuid, label: sop.department.name });
    }
    return rows;
  }, [departments, sop.department]);

  const onSubmit = form.handleSubmit((values) => {
    setFormError(null);
    const body = sopSettingsFormToBody(values, sop, canMove, canSetRegulatoryKind);
    if (Object.keys(body).length === 0) {
      onOpenChange(false);
      return;
    }
    update.mutate(
      { sopUuid: sop.uuid, body },
      {
        onSuccess: () => {
          showSuccessToast("Settings saved.");
          onOpenChange(false);
        },
        onError: (error) => {
          const target = sopWriteErrorTarget(error, {
            hasDepartmentField: canMove,
            hasRegulatoryField: canSetRegulatoryKind,
          });
          if (target.kind === "field") {
            form.setError(target.field, { type: "server", message: target.message });
          } else if (target.kind === "regulatory") {
            form.setError("regulatory_kind", { type: "server", message: target.message });
          } else if (target.kind === "form") {
            setFormError(target.message);
          } else {
            showApiErrorToast(error, "Couldn't save the settings.");
          }
        },
      },
    );
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title="SOP settings"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={FORM_ID}
          onCancel={() => onOpenChange(false)}
          submitLabel="Save"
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
          {canMove ? (
            <EditSelectField
              control={form.control}
              name="department_uuid"
              label="Department"
              options={departmentOptions}
              required
              disabled={pending}
            />
          ) : null}
          {canSetRegulatoryKind ? (
            <>
              <EditSelectField
                control={form.control}
                name="regulatory_kind"
                label="Drug and alcohol materials"
                options={REGULATORY_KIND_OPTIONS}
                required
                disabled={pending}
              />
              <p className="px-1 text-xs text-label-secondary">
                The drug and alcohol policy (49 CFR 382.601): consent item 9 opens it and drivers
                sign its receipt. It always needs an acknowledgment.
              </p>
            </>
          ) : null}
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
