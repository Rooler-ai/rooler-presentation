"use client";

import { useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { IncidentFileRead } from "@/shared/api/generated/models";
import { getApiErrorMessage, httpStatusOf } from "@/shared/lib";
import {
  EditDateField,
  EditEntityField,
  EditTextField,
  EditTimeField,
  FormModal,
  FormModalFooter,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { IconEdit02 } from "@/shared/ui/icons";

import { useEditIncidentFileMutation } from "../../hooks/use-incident-file-edit";
import {
  editErrorField,
  editIncidentFileSchema,
  incidentFileEditValues,
  refusalDetail,
  toIncidentFileUpdate,
  type EditIncidentFileValues,
} from "../../lib/edit-incident-file-form";
import { FormError } from "../parts";

const FORM_ID = "edit-incident-file-form";

/** The header buttons' look (the view's and the crash page's `HEAD_BUTTON`). */
const HEAD_BUTTON = "h-9 gap-1.5 rounded-[10px] border-line px-3 shadow-none";

/**
 * The file header's Edit (handoff 45, BAC-569 #3): shown while
 * `file.can_edit` (claim:update). Opens a 440px form over `IncidentFileUpdate`
 * — the title, when and where, the owner, the driver, truck, trailer and load.
 * A crash file shows the six fields its crash owns read only (the crash's own
 * Edit changes them) and is labelled "Edit the file", since the crash's Edit
 * sits beside it. Mount it in `SafetyRecordFrame`'s `actions`.
 */
export function EditIncidentFileButton({ file }: { file: IncidentFileRead }) {
  const [open, setOpen] = useState(false);
  const edit = useEditIncidentFileMutation(file.uuid, file.crash?.uuid ?? null);
  const pending = edit.isPending;

  if (!file.can_edit) return null;
  return (
    <>
      <Button type="button" variant="outline" className={HEAD_BUTTON} onClick={() => setOpen(true)}>
        <IconEdit02 className="size-4" aria-hidden />
        {file.kind === "crash" ? "Edit the file" : "Edit"}
      </Button>
      <FormModal
        open={open}
        onOpenChange={(next) => {
          if (!pending) setOpen(next);
        }}
        title="Edit the file"
        size="sm"
        keepOnOutsidePress
        footer={
          <FormModalFooter formId={FORM_ID} onCancel={() => setOpen(false)} isPending={pending} />
        }
      >
        <EditIncidentFileFields file={file} edit={edit} onDone={() => setOpen(false)} />
      </FormModal>
    </>
  );
}

/** The modal's body; mounted only while it is open, so each opening starts from the file. */
function EditIncidentFileFields({
  file,
  edit,
  onDone,
}: {
  file: IncidentFileRead;
  edit: ReturnType<typeof useEditIncidentFileMutation>;
  onDone: () => void;
}) {
  const before = useMemo(() => incidentFileEditValues(file), [file]);
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<EditIncidentFileValues>({
    resolver: zodResolver(editIncidentFileSchema),
    defaultValues: before,
  });
  const pending = edit.isPending;
  const crashOwned = file.kind === "crash";
  const lockCrash = pending || crashOwned;
  // The file's label names only the file's own pick: while another picked
  // value resolves, its picker must not show that name for it.
  const watched = useWatch({ control: form.control });
  const labelFor = (field: "owner" | "driver" | "truck" | "trailer" | "load") => {
    const ref = file[field];
    return ref?.uuid && watched[field] === ref.uuid ? (ref.label ?? null) : null;
  };

  const onSubmit = form.handleSubmit((values) => {
    setFormError(null);
    const body = toIncidentFileUpdate(values, before, file.kind);
    if (Object.keys(body).length === 0) {
      onDone();
      return;
    }
    edit.mutate(body, {
      onSuccess: () => {
        showSuccessToast("File updated");
        onDone();
      },
      onError: (error) => {
        // A refusal's sentence goes on its field or above the buttons, as sent;
        // the axios interceptor has already reported the failure.
        const detail = refusalDetail(error);
        if (detail) {
          const field = editErrorField(detail);
          if (field) form.setError(field, { message: detail }, { shouldFocus: true });
          else setFormError(detail);
          return;
        }
        if (httpStatusOf(error) === 422) {
          setFormError(getApiErrorMessage(error, "Check the file's details."));
          return;
        }
        showApiErrorToast(error, "Couldn't update the file.");
      },
    });
  });

  return (
    <Form {...form}>
      <form
        id={FORM_ID}
        onSubmit={(event) => {
          event.preventDefault();
          void onSubmit();
        }}
        className="flex flex-col gap-3"
      >
        {crashOwned ? (
          <p className="text-sm/5 font-medium text-label-secondary">
            The date, the place, the driver, the units and the load come from the crash. Edit the
            crash to change them.
          </p>
        ) : null}
        <div className="flex flex-col gap-2">
          <EditTextField
            control={form.control}
            name="title"
            label="Title"
            required
            disabled={pending}
          />
          <div className="grid grid-cols-2 gap-2">
            <EditDateField
              control={form.control}
              name="occurredDate"
              label="When it happened"
              disabled={lockCrash}
            />
            <EditTimeField
              control={form.control}
              name="occurredTime"
              label="Time"
              disabled={lockCrash}
            />
          </div>
          <EditTextField control={form.control} name="place" label="Place" disabled={lockCrash} />
          <EditEntityField
            control={form.control}
            name="owner"
            label="File owner"
            entityType="user"
            selectedLabel={labelFor("owner")}
            disabled={pending}
          />
          <EditEntityField
            control={form.control}
            name="driver"
            label="Driver"
            entityType="driver"
            selectedLabel={labelFor("driver")}
            disabled={lockCrash}
          />
          <EditEntityField
            control={form.control}
            name="truck"
            label="Truck"
            entityType="truck"
            params={{ allowUnavailable: true }}
            selectedLabel={labelFor("truck")}
            disabled={lockCrash}
          />
          <EditEntityField
            control={form.control}
            name="trailer"
            label="Trailer"
            entityType="trailer"
            params={{ allowUnavailable: true }}
            selectedLabel={labelFor("trailer")}
            disabled={lockCrash}
          />
          <EditEntityField
            control={form.control}
            name="load"
            label="Load"
            entityType="load"
            selectedLabel={labelFor("load")}
            disabled={lockCrash}
          />
        </div>
        <FormError>{formError}</FormError>
      </form>
    </Form>
  );
}
