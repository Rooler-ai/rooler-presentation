"use client";

import { logger } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useTargetCompanyUuid } from "@/shared/tenancy";

import { useEffect, useRef, useState } from "react";
import { useForm, type FieldErrors, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { InspectionType, type InspectionListItem } from "@/shared/api/generated/models";
import { createInspectionFormSchema, type CreateInspectionFormValues } from "@/shared/schemas";
import { showApiErrorToast, showSuccessToast, WizardStepBar, type WizardStep } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconArrowNarrowLeft, IconArrowNarrowRight } from "@/shared/ui/icons";

import { inspectionToFormValues, toPayload } from "../../lib/inspection-form-mapper";
import { useCreateInspectionMutation, useUpdateInspectionMutation } from "../../hooks";
import {
  DatesLocationStep,
  DriversEquipmentStep,
  FeesFindingsStep,
  type InspectionLockedField,
} from "./inspection-form-steps";

const DEFAULT_VALUES: CreateInspectionFormValues = {
  // The two required pickers start as "" rather than null — that is what an
  // emptied `EditEntityField` writes, so the schema sees one empty shape.
  first_driver_uuid: "",
  second_driver_uuid: null,
  truck_uuid: "",
  trailer_uuid: null,
  load_uuid: null,
  type: InspectionType.inspection,
  frequency: null,
  inspection_level: null,
  data_q: null,
  inspection_date: "",
  due_date: "",
  expires: "",
  court_date: "",
  court_time: "",
  location: "",
  city: "",
  state: "",
  note: "",
  violation_found: false,
  fee_is_percent: false,
  fee_value: "",
  violations: [],
};

const STEPS = [
  { key: "drivers", label: "Drivers & equipment" },
  { key: "dates", label: "Dates & location" },
  { key: "fees", label: "Fees & findings" },
] as const satisfies readonly WizardStep[];

type StepKey = (typeof STEPS)[number]["key"];

/**
 * Fields each step owns — validated on Next so an error surfaces on the step
 * that holds it rather than at the end.
 */
const STEP_FIELDS: Record<StepKey, ReadonlyArray<keyof CreateInspectionFormValues>> = {
  drivers: [
    "first_driver_uuid",
    "second_driver_uuid",
    "truck_uuid",
    "trailer_uuid",
    "load_uuid",
    "type",
    "frequency",
    "inspection_level",
    "data_q",
  ],
  dates: [
    "inspection_date",
    "due_date",
    "expires",
    "court_date",
    "court_time",
    "location",
    "city",
    "state",
  ],
  fees: ["fee_value", "violation_found", "fee_is_percent", "note"],
};

/** Typed `Object.keys` — the form's values are flat primitives throughout. */
const keysOf = (values: CreateInspectionFormValues) =>
  Object.keys(values) as Array<keyof CreateInspectionFormValues>;

export type InspectionFormMode = "create" | "edit";

export interface InspectionFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** "create" opens a blank form; "edit" prefills from {@link inspection}. */
  mode: InspectionFormMode;
  /** The inspection being edited — required in "edit" mode. */
  inspection?: InspectionListItem | null;
  /**
   * Values a "create" form opens with, over {@link DEFAULT_VALUES} — a truck
   * detail page opens the form already knowing the truck and who is on it.
   * Ignored in "edit" mode, where the record itself is the prefill. Memoise it:
   * a new object on every render re-seeds the untouched form.
   */
  createDefaults?: Partial<CreateInspectionFormValues>;
  /**
   * Fields the host owns and the user may not change (the truck, on that
   * truck's own page). Prefilled but disabled — the rest of the prefill stays
   * editable.
   */
  lockedFields?: ReadonlyArray<InspectionLockedField>;
  /** Optional callback after a successful save (e.g. extra cache work). */
  onSaved?: () => void | Promise<void>;
}

/**
 * Create / edit inspection modal (Figma 1971:158081): an 880px dialog whose
 * body is a three-step wizard — drivers & equipment, dates & location, fees &
 * findings — over a Back / Next footer that finishes on the last step.
 *
 * One form across all three steps: the steps only decide what is on screen, so
 * a value typed on step 1 survives a trip back from step 3, and the save posts
 * everything at once. Edit walks the same steps and saves from the same last
 * button — the record already exists, so nothing is created step by step.
 */
export function InspectionFormDialog({
  open,
  onOpenChange,
  mode,
  inspection = null,
  createDefaults,
  lockedFields,
  onSaved,
}: InspectionFormDialogProps) {
  const isEdit = mode === "edit";
  const canCreate = useCan(PERMISSIONS.INSPECTION_CREATE);
  const canUpdate = useCan(PERMISSIONS.INSPECTION_UPDATE);
  // Stepping is free; only the last step's save is gated.
  const canSave = isEdit ? canUpdate : canCreate;
  const createInspection = useCreateInspectionMutation();
  const updateInspection = useUpdateInspectionMutation();
  // The pickers list the record's company (edit) — never the whole selection,
  // where another company's driver or unit is a 400.
  const targetCompanyUuid = useTargetCompanyUuid();
  const companyUuid = isEdit ? (inspection?.company?.uuid ?? null) : targetCompanyUuid;

  const [step, setStep] = useState<StepKey>("drivers");
  const stepIndex = STEPS.findIndex((entry) => entry.key === step);
  const isLastStep = stepIndex === STEPS.length - 1;

  const form = useForm<CreateInspectionFormValues>({
    resolver: zodResolver(
      createInspectionFormSchema,
    ) as unknown as Resolver<CreateInspectionFormValues>,
    defaultValues: DEFAULT_VALUES,
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  /**
   * What the open form was last seeded with, and for which target. Cleared on
   * close, so every opening seeds again — the form is a long-lived instance
   * behind a dialog that only unmounts its fields.
   */
  const seed = useRef<{ target: string; values: CreateInspectionFormValues } | null>(null);

  // Prefill (edit) or seed from the host's defaults (create) whenever the dialog
  // opens for a new target, and always land back on the first step.
  useEffect(() => {
    if (!open) {
      seed.current = null;
      return;
    }

    const target = isEdit ? `edit:${inspection?.uuid ?? ""}` : "create";
    const values =
      isEdit && inspection
        ? inspectionToFormValues(inspection)
        : { ...DEFAULT_VALUES, ...createDefaults };

    // Already seeded for this target: the only reason to run again is the host's
    // defaults resolving a beat late (they come from a query). Re-seed while the
    // form still holds exactly what was seeded into it — never over typing.
    if (seed.current?.target === target) {
      const previous = seed.current.values;
      const untouched = keysOf(previous).every((key) => form.getValues(key) === previous[key]);
      const changed = keysOf(values).some((key) => values[key] !== previous[key]);
      if (!untouched || !changed) return;
    }

    seed.current = { target, values };
    form.reset(values);
    setStep("drivers");
  }, [open, isEdit, inspection, createDefaults, form]);

  const handleOpenChange = (value: boolean) => {
    if (!value) form.reset(DEFAULT_VALUES);
    onOpenChange(value);
  };

  const handleNext = async () => {
    const valid = await form.trigger([...STEP_FIELDS[step]]);
    if (!valid) return;
    const next = STEPS[stepIndex + 1];
    if (next) setStep(next.key);
  };

  /**
   * The footer's primary button and Enter both land here — advance, or save on
   * the last step. One path, and the button's `type` never changes: switching
   * it from "button" to "submit" mid-click made React flush the new type before
   * the browser ran the click's default action, so stepping onto the last step
   * submitted the form on that very click.
   */
  const handleStepSubmit = () => {
    if (isLastStep) void form.handleSubmit(handleSubmit, showFirstInvalidStep)();
    else void handleNext();
  };

  /**
   * The final save validates every step, so an error can sit on a step that is
   * off screen — editing a record that predates a field becoming required, say.
   * Jump to the first step that holds one instead of leaving Finish looking
   * broken.
   */
  const showFirstInvalidStep = (errors: FieldErrors<CreateInspectionFormValues>) => {
    const invalid = STEPS.find((entry) =>
      STEP_FIELDS[entry.key].some((field) => Boolean(errors[field])),
    );
    if (invalid) setStep(invalid.key);
  };

  const handleBack = () => {
    const previous = STEPS[stepIndex - 1];
    if (previous) setStep(previous.key);
  };

  const handleSubmit = async (values: CreateInspectionFormValues) => {
    const payload = toPayload(values);
    try {
      if (isEdit && inspection) {
        await updateInspection.mutateAsync({ uuid: inspection.uuid, payload });
        showSuccessToast("Inspection updated.");
      } else {
        await createInspection.mutateAsync(payload);
        showSuccessToast("Inspection created.");
      }
      await onSaved?.();
      handleOpenChange(false);
    } catch (error) {
      logger.captureException(error, {
        source: isEdit ? "inspection/update" : "inspection/create",
      });
      showApiErrorToast(error, `Couldn't ${isEdit ? "update" : "create"} the inspection.`);
    }
  };

  const isSubmitting =
    form.formState.isSubmitting || createInspection.isPending || updateInspection.isPending;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        // 880×682 in the design, and the same height on every step so the
        // footer doesn't jump as the steps' field counts differ; short
        // viewports cap it and the field panel scrolls instead.
        className="flex h-[682px] max-h-[90vh] flex-col gap-0 overflow-hidden rounded-3xl p-0 sm:max-w-[880px]"
      >
        <div className="flex h-[54px] shrink-0 items-center justify-between border-b border-line px-4 py-3">
          <DialogTitle className="text-xl leading-8 font-medium text-label">
            {isEdit ? "Edit inspection" : "Create inspection"}
          </DialogTitle>
          <DialogClose className="cursor-pointer text-base leading-5 font-medium text-status-red outline-none">
            Close
          </DialogClose>
        </div>

        <Form {...form}>
          <form
            // Enter inside a field must not save from step 1 or 2 — it steps
            // forward, exactly like the footer button.
            onSubmit={(event) => {
              event.preventDefault();
              handleStepSubmit();
            }}
            className="flex min-h-0 flex-1 flex-col"
            noValidate
          >
            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden p-4">
              <div className="flex shrink-0 items-center justify-center rounded-2xl border border-line bg-surface-card p-4">
                <WizardStepBar
                  steps={STEPS}
                  current={step}
                  label="Create inspection progress"
                  className="max-w-[526px]"
                />
              </div>

              {/* The panel holds still and scrolls inside itself, so the footer
                  never moves between steps of different heights. */}
              <div className="min-h-0 flex-1 overflow-y-auto rounded-2xl border border-line bg-surface-card px-4 py-6">
                {/* 480px column, centred in the modal, its groups 16px apart. */}
                <div className="mx-auto flex w-full max-w-[480px] flex-col gap-4">
                  {step === "drivers" ? (
                    <DriversEquipmentStep
                      control={form.control}
                      // Editing an existing record is not scoped to the host's
                      // page, so nothing is pinned there.
                      lockedFields={isEdit ? undefined : lockedFields}
                      companyUuid={companyUuid}
                    />
                  ) : null}
                  {step === "dates" ? <DatesLocationStep control={form.control} /> : null}
                  {step === "fees" ? <FeesFindingsStep control={form.control} /> : null}
                </div>
              </div>
            </div>

            <div className="flex h-[68px] shrink-0 items-center justify-end gap-2 border-t border-line px-4">
              <Button
                type="button"
                variant="outline"
                onClick={handleBack}
                disabled={stepIndex === 0 || isSubmitting}
                className="h-9 min-w-[100px] cursor-pointer rounded-[10px] shadow-none"
              >
                <IconArrowNarrowLeft className="size-4" />
                Back
              </Button>
              {isLastStep && !canSave ? null : (
                <Button
                  type="button"
                  onClick={handleStepSubmit}
                  disabled={isSubmitting}
                  className="h-9 min-w-[100px] cursor-pointer rounded-[10px] px-4 shadow-none"
                >
                  {isSubmitting ? (
                    <Spinner className="size-4" />
                  ) : isLastStep ? (
                    isEdit ? (
                      "Save changes"
                    ) : (
                      "Finish"
                    )
                  ) : (
                    <>
                      Next
                      <IconArrowNarrowRight className="size-4" />
                    </>
                  )}
                </Button>
              )}
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
