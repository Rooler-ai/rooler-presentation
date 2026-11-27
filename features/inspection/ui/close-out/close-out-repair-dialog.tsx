"use client";

import { useEffect, useRef, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { CloseOutRead, ViolationRepairRead } from "@/shared/api/generated/models";
import { useUploadFiles } from "@/shared/hooks";
import { getApiErrorMessage, isValidationError, logger, normalizeError } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import {
  inspectionRepairFormSchema,
  type InspectionRepairFormValues,
  type InspectionRepairMode,
} from "@/shared/schemas";
import {
  EditDateField,
  EditFieldRow,
  EditSelectField,
  EditTextareaField,
  EditTextField,
  FormModal,
  SegmentedControl,
  showApiErrorToast,
  showSuccessToast,
  UploadDropzone,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/ui/components/collapsible";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconAlertTriangle, IconChevronDown, IconShare01 } from "@/shared/ui/icons";

import {
  useCompanyTimeZone,
  useRepairViolationMutation,
  useRepairWorkOrdersQuery,
  useUploadRepairProofMutation,
} from "../../hooks";
import {
  defaultRepairMode,
  repairErrorField,
  repairFormDefaults,
  repairFormToBody,
  repairSavedMessage,
  suggestedWorkOrder,
  violationUnitLabel,
} from "../../lib/close-out";
import { REPAIRED_BY_KIND_OPTIONS } from "../../model/close-out";
import { CloseOutWorkOrderPicker } from "./close-out-work-order-picker";

const FORM_ID = "inspection-repair-form";
const ACCEPT = "application/pdf,image/*";
/** The backend accepts up to 50 MB per uploaded file. */
const MAX_SIZE = 50 * 1024 * 1024;
const MAX_FILES = 10;
const SAVE_FAILED = "Couldn't save the repair.";

const MODE_OPTIONS: readonly { value: InspectionRepairMode; label: string }[] = [
  { value: "work_order", label: "From a work order" },
  { value: "manual", label: "Enter details" },
];

/** The fields that are optional overrides when the repair comes from a work order. */
const OVERRIDE_FIELDS: ReadonlySet<string> = new Set(["repaired_on", "repaired_by_kind", "note"]);

/**
 * "Record repair" for one vehicle violation (§36), two ways:
 *
 * - **From a work order** (the default when the unit has one — the suggested
 *   one preselected with its reason): link one of the unit's open work orders
 *   or those completed since the inspection. The backend takes the date (its
 *   completed day; linking an open one completes it), who fixed it (vendor or
 *   assignee), a "Repaired under WO-…" note and its attachments as proof — the
 *   link itself counts as proof, so no file is needed. "Change date / who /
 *   note" opens optional overrides, sent only when filled (what is sent wins).
 * - **Enter details**: when it was repaired (between the inspection and today),
 *   who fixed it (kind + an optional label like "Houston yard shop"), what was
 *   done, and the proof — a photo or the invoice, PDF or image, 50 MB each. The
 *   proof is uploaded first into the close-out's `repair_proof_upload` folder,
 *   then the repair is saved with the file uuids; a failed save keeps the uuid
 *   of each file already uploaded, so a retry uploads only the files picked since.
 *
 * Success → "Repair saved" (+ the work order and the driver reports it closed)
 * and the modal closes. A 422 is shown on the form — on the field its sentence
 * names (a work order refusal under the picker), else above the form's end;
 * other refusals (409 once signed, …) are toasted. The modal stays open.
 */
export function CloseOutRepairDialog({
  closeOut,
  violation,
  open,
  onOpenChange,
}: {
  closeOut: CloseOutRead;
  /** The violation being repaired — kept by the caller while the modal fades out. */
  violation: ViolationRepairRead | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const upload = useUploadRepairProofMutation();
  const repair = useRepairViolationMutation(closeOut.inspection_uuid);
  const picker = useRepairWorkOrdersQuery(closeOut.inspection_uuid, violation?.uuid ?? null, open);
  /** Proof already uploaded on an earlier attempt, by picked file — a retry uploads only new picks. */
  const uploaded = useRef(new Map<File, string>());
  /** The opening mode is chosen once the picker answers (an error → typed by hand). */
  const [modeSettled, setModeSettled] = useState(false);
  const target = closeOut.repair_proof_upload ?? null;
  const folderMissing = !target?.folder_uuid;
  const isPending = upload.isPending || repair.isPending;
  // The backend checks "repaired on or before today" on the company's clock.
  const timeZone = useCompanyTimeZone();

  const form = useForm<InspectionRepairFormValues>({
    resolver: zodResolver(
      inspectionRepairFormSchema,
    ) as unknown as Resolver<InspectionRepairFormValues>,
    defaultValues: repairFormDefaults(closeOut, new Date(), timeZone),
  });
  const { reset, setValue, formState } = form;

  const files = useUploadFiles({
    multiple: true,
    maxFiles: MAX_FILES,
    accept: ACCEPT,
    maxSize: MAX_SIZE,
    onFilesChange: (picked) => {
      setValue(
        "files",
        picked.map((entry) => entry.file).filter((file): file is File => file instanceof File),
        { shouldValidate: formState.isSubmitted },
      );
    },
  });
  const { clearFiles } = files.actions;

  // Every opening starts clean: repaired today, nothing picked, the mode chosen afresh.
  const violationUuid = violation?.uuid;
  useEffect(() => {
    if (!open) return;
    reset(repairFormDefaults(closeOut, new Date(), timeZone));
    clearFiles();
    uploaded.current = new Map();
    setModeSettled(false);
    // The close-out object changes on every refetch; re-seed only when another violation opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, violationUuid]);

  // Once the picker answers: from a work order when the unit has one, the suggestion preselected.
  const pickerSettled = picker.isSuccess || picker.isError;
  useEffect(() => {
    if (!open || modeSettled || !pickerSettled) return;
    const candidates = picker.isSuccess ? picker.data : [];
    if (defaultRepairMode(candidates) === "work_order") {
      reset(
        repairFormDefaults(
          closeOut,
          new Date(),
          timeZone,
          "work_order",
          suggestedWorkOrder(candidates)?.uuid ?? "",
        ),
      );
    }
    setModeSettled(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, modeSettled, pickerSettled]);

  // The company's zone may arrive after opening: move "today" without wiping what was typed.
  useEffect(() => {
    if (!open || !timeZone) return;
    const { max_date: max } = repairFormDefaults(closeOut, new Date(), timeZone);
    if (form.getValues("max_date") === max) return;
    setValue("max_date", max);
    if (form.getValues("repaired_on") > max) setValue("repaired_on", max);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, timeZone]);

  const mode = form.watch("mode");
  const fromWorkOrder = mode === "work_order";
  const overridesOpen = form.watch("overrides_open");

  if (!violation) return null;

  const changeMode = (next: InspectionRepairMode) => {
    if (next === mode) return;
    form.clearErrors();
    const { max_date: max, min_date: min, repaired_on: date } = form.getValues();
    setValue("mode", next);
    // From a work order an empty date is the work order's; typed by hand it starts on today.
    if (next === "work_order" && date === max) setValue("repaired_on", "");
    if (next === "manual" && date === "" && !(min && min > max)) setValue("repaired_on", max);
  };

  /** A 422 goes on the field its sentence names (opening the overrides for one); false = not a 422. */
  const showRefusal = (error: unknown, linking: boolean): boolean => {
    if (!isValidationError(normalizeError(error))) return false;
    const message = getApiErrorMessage(error, SAVE_FAILED);
    let field = repairErrorField(message);
    if (linking) {
      if (field === "files") field = "root";
      else if (OVERRIDE_FIELDS.has(field)) setValue("overrides_open", true);
      // Cancelled, gone or moved: show the picker as it is now.
      else if (field === "work_order_uuid") void picker.refetch();
    } else if (field === "work_order_uuid") {
      field = "root";
    }
    form.setError(field === "root" ? "root.server" : field, { message });
    return true;
  };

  const save = async (values: InspectionRepairFormValues, fileUuids: string[]) => {
    const result = await repair.mutateAsync({
      violationUuid: violation.uuid,
      body: repairFormToBody(values, fileUuids),
    });
    showSuccessToast(repairSavedMessage(result));
    onOpenChange(false);
  };

  const onSubmit = async (values: InspectionRepairFormValues) => {
    if (values.mode === "work_order") {
      try {
        // The work order is the proof — nothing to upload.
        await save(values, []);
      } catch (error) {
        logger.captureException(error, { source: "inspection/close-out/record-repair-wo" });
        if (!showRefusal(error, true)) showApiErrorToast(error, SAVE_FAILED);
      }
      return;
    }
    if (!target?.folder_uuid) return;
    try {
      const known = uploaded.current;
      const fresh = values.files.filter((file) => !known.has(file));
      if (fresh.length > 0) {
        const freshUuids = await upload.mutateAsync({ target, files: fresh });
        fresh.forEach((file, index) => {
          const uuid = freshUuids[index];
          if (uuid) known.set(file, uuid);
        });
      }
      await save(
        values,
        values.files.flatMap((file) => known.get(file) ?? []),
      );
    } catch (error) {
      // "One of the attached files wasn't found. Upload it again." — the next try uploads afresh.
      if (/attached files/i.test(getApiErrorMessage(error, ""))) uploaded.current = new Map();
      logger.captureException(error, { source: "inspection/close-out/record-repair" });
      if (!showRefusal(error, false)) showApiErrorToast(error, SAVE_FAILED);
    }
  };

  const filesError = formState.errors.files?.message;
  const rootError = formState.errors.root?.server?.message;
  const unit = violationUnitLabel(violation);
  const candidates = picker.data ?? [];

  const detailFields = (
    <>
      <EditFieldRow>
        <EditDateField
          control={form.control}
          name="repaired_on"
          label="Repaired on"
          min={form.watch("min_date") || undefined}
          max={form.watch("max_date") || undefined}
          required={!fromWorkOrder}
          disabled={isPending}
        />
        <EditSelectField
          control={form.control}
          name="repaired_by_kind"
          label="Who fixed it"
          options={REPAIRED_BY_KIND_OPTIONS}
          required={!fromWorkOrder}
          disabled={isPending}
        />
      </EditFieldRow>
      <EditTextField
        control={form.control}
        name="repaired_by_label"
        label="Shop or person (optional)"
        placeholder="e.g. Houston yard shop"
        disabled={isPending}
      />
      <EditTextareaField
        control={form.control}
        name="note"
        label={fromWorkOrder ? "What was done (optional)" : "What was done"}
        placeholder="e.g. Replaced the lamp and checked the wiring"
        disabled={isPending}
      />
    </>
  );

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!isPending) onOpenChange(next);
      }}
      title={`Record repair · ${violation.code}`}
      size="md"
      keepOnOutsidePress
      footer={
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
          <Button
            type="submit"
            form={FORM_ID}
            className="h-9 rounded-[10px]"
            disabled={isPending || !modeSettled || (!fromWorkOrder && folderMissing)}
          >
            {isPending ? <Spinner className="size-4" /> : null}
            {upload.isPending ? "Uploading…" : "Save repair"}
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form
          id={FORM_ID}
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-3"
          noValidate
        >
          <div className="flex flex-col gap-0.5 rounded-2xl bg-surface-secondary p-3">
            <p className="text-sm/5 font-semibold text-label">
              {violation.description || violation.code}
            </p>
            {unit || violation.location_detail ? (
              <p className="text-sm/5 font-medium text-label-tertiary">
                {[unit, violation.location_detail].filter(Boolean).join(" · ")}
              </p>
            ) : null}
          </div>

          {!modeSettled ? (
            <div className="flex h-40 items-center justify-center" aria-busy="true">
              <Spinner className="size-5 text-label-tertiary" />
            </div>
          ) : (
            <>
              <SegmentedControl
                value={mode}
                onValueChange={changeMode}
                options={MODE_OPTIONS}
                ariaLabel="How to record the repair"
                className="self-start"
              />

              {fromWorkOrder ? (
                <>
                  <CloseOutWorkOrderPicker
                    candidates={candidates}
                    value={form.watch("work_order_uuid")}
                    onChange={(uuid) =>
                      setValue("work_order_uuid", uuid, { shouldValidate: formState.isSubmitted })
                    }
                    disabled={isPending}
                    error={formState.errors.work_order_uuid?.message}
                  />
                  {candidates.length > 0 ? (
                    <Collapsible
                      open={overridesOpen}
                      onOpenChange={(next) => setValue("overrides_open", next)}
                      className="rounded-[10px] border border-line"
                    >
                      <CollapsibleTrigger className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2.5 text-sm font-medium text-label">
                        Change date / who / note
                        <IconChevronDown
                          className={cn(
                            "size-4 shrink-0 text-label-tertiary transition-transform",
                            overridesOpen && "rotate-180",
                          )}
                          aria-hidden="true"
                        />
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <div className="flex flex-col gap-3 border-t border-line px-3 py-3">
                          <p className="text-sm/5 font-medium text-label-tertiary">
                            Left empty, these come from the work order: its completed day (today if
                            it&apos;s still open — saving completes it), its vendor or assignee, and
                            a &quot;Repaired under&quot; note. Its attachments are the proof.
                          </p>
                          {detailFields}
                        </div>
                      </CollapsibleContent>
                    </Collapsible>
                  ) : null}
                </>
              ) : (
                <>
                  {detailFields}
                  <div className="flex flex-col gap-1">
                    {folderMissing ? (
                      <div className="flex items-start gap-2 rounded-2xl bg-surface-secondary p-3 text-sm/5 font-medium text-label-secondary">
                        <IconAlertTriangle
                          className="mt-0.5 size-4 shrink-0 text-accent-orange"
                          aria-hidden="true"
                        />
                        <p>
                          This inspection&apos;s files folder isn&apos;t set up, so proof can&apos;t
                          be uploaded and the repair can&apos;t be saved yet. Ask your administrator
                          to set up the system folders — or record it from a work order.
                        </p>
                      </div>
                    ) : null}
                    <UploadDropzone
                      files={files}
                      title="Drag and drop a photo or the invoice here, or click to browse"
                      caption="PDF or image, up to 50 MB each. It backs up the signature on the report."
                      captionClassName="leading-5 text-label-tertiary"
                      icon={
                        <IconShare01
                          className="mb-2.5 size-8 text-label-secondary"
                          aria-hidden="true"
                        />
                      }
                      zoneClassName="h-40 bg-surface-card"
                      disabled={isPending || folderMissing}
                    />
                    {filesError ? (
                      <p role="alert" className="text-sm/5 font-medium text-accent-red">
                        {filesError}
                      </p>
                    ) : null}
                  </div>
                </>
              )}
            </>
          )}

          {rootError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl bg-surface-secondary p-3 text-sm/5 font-medium text-accent-red"
            >
              <IconAlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <p>{rootError}</p>
            </div>
          ) : null}
        </form>
      </Form>
    </FormModal>
  );
}
