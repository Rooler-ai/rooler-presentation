"use client";

import { useCallback, useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import { getErrorMessage } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { COMPANY_PARAM } from "@/shared/tenancy";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import {
  setCompanyChoiceError,
  showApiErrorToast,
  showErrorToast,
  showSuccessToast,
  useScopedRouter,
  WizardStepBar,
} from "@/shared/ui";
import { IconArrowNarrowLeft, IconArrowNarrowRight } from "@/shared/ui/icons";

import {
  createTruckFormValuesToRequest,
  useCreateTruckMutation,
  useUploadTruckImageMutation,
} from "@/features/trucks";
import { EntityDocumentsStep } from "@/widgets/entity-documents-step";
import {
  TruckDetailsStep,
  TRUCK_DETAILS_FORM_ID,
  type TruckDetailsStepProps,
} from "./truck-details-step";
import { useCreateCompanyTarget } from "../model/use-create-company-target";
import {
  TRUCK_WIZARD_STEPS,
  isTruckWizardStep,
  truckWizardStepIndex,
  type TruckWizardStep,
} from "../model/wizard-steps";

/**
 * Add truck (Figma 1686:121777) — a two-step wizard on its own route rather
 * than the old side drawer, because Documents is a full screen of its own.
 *
 * Step and created-truck uuid live in the URL: finishing step 1 creates the
 * truck and step 2 uploads against that same record, so a reload or a shared
 * link must not lose which truck is being set up — and must not create a
 * second one.
 *
 * Under several selected companies step 1 also asks which company the truck is
 * assigned to (or the pool); a company outside the current `?company=` list is
 * added to it before step 2, or the uploads and the list would 404 / miss it.
 */
export function CreateTruckWizard() {
  const router = useScopedRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // Step 1 is the only create — step 2 uploads against an existing record.
  const canCreate = useCan(PERMISSIONS.TRUCK_CREATE);
  const company = useCreateCompanyTarget();

  const { mutateAsync: createTruck, isPending: isCreating } = useCreateTruckMutation();
  const { mutateAsync: uploadImage, isPending: isUploadingImage } = useUploadTruckImageMutation();

  // The photo is its own call — `TruckCreate` carries no image — so it is held
  // here until step 1 produces a uuid to upload it against.
  const [image, setImage] = useState<File | null>(null);

  const stepParam = searchParams.get("step");
  const truckUuid = searchParams.get("truck");
  // A later step only means something once the truck exists — a hand-typed or
  // stale `?step=documents` falls back to the start rather than claiming the
  // record was already created.
  const step: TruckWizardStep =
    isTruckWizardStep(stepParam) && (stepParam === "details" || truckUuid) ? stepParam : "details";

  const trucksHref = "/fleet/trucks";

  const goToStep = useCallback(
    (next: TruckWizardStep, created?: { truck?: string; companyParam?: string }) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("step", next);
      if (created?.truck) params.set("truck", created.truck);
      // The widened selection rides the same replace — one navigation, and the
      // Documents step already runs under a selection that contains the truck.
      if (created?.companyParam) params.set(COMPANY_PARAM, created.companyParam);
      router.replace(`${pathname}?${params.toString()}`);
    },
    [pathname, router, searchParams],
  );

  const handleCancel = () => router.push(trucksHref);

  const handleDetailsSubmit = useCallback<TruckDetailsStepProps["onSubmit"]>(
    async (values, { setError }) => {
      // Re-submitting an already-created truck would open a duplicate record;
      // the step is read-only once the uuid exists, and this is the belt to
      // that suspenders.
      if (truckUuid) {
        goToStep("documents");
        return;
      }

      const target = company.resolve(values.company_uuid);
      try {
        const created = await createTruck(createTruckFormValuesToRequest(values, target));
        showSuccessToast("Truck created");
        // Widening the selection is a change the user did not ask for — say so.
        const widened = company.widen(target);
        if (widened) showSuccessToast(`${widened.companyName} added to your selection`);

        // The truck exists either way — a failed photo is reported and the
        // wizard moves on rather than stranding the operator on a step whose
        // record was already written. The photo stays editable on the truck.
        if (image) {
          try {
            await uploadImage({ uuid: created.uuid, image });
          } catch (error) {
            showErrorToast(`Truck created, but the photo failed: ${getErrorMessage(error)}`);
          }
        }

        goToStep("documents", { truck: created.uuid, companyParam: widened?.companyParam });
      } catch (error) {
        // A "needs exactly one company" 422 belongs on the company field; every
        // other refusal (a duplicate number — unique per organization now — or
        // a missing `truck:assign`) is the backend's sentence, toasted as is.
        if (!setCompanyChoiceError(error, setError)) {
          showApiErrorToast(error, "Could not create the truck.");
        }
      }
    },
    [company, createTruck, goToStep, image, truckUuid, uploadImage],
  );

  const stepIndex = truckWizardStepIndex(step);
  const isLastStep = stepIndex === TRUCK_WIZARD_STEPS.length - 1;
  // Step 1 can run two calls back to back; the footer stays busy for both.
  const isPending = isCreating || isUploadingImage;

  // Only step 1 owns a form submit; Documents uploads as it goes, so its Finish
  // just leaves the wizard.
  const stepFormId = step === "details" ? TRUCK_DETAILS_FORM_ID : null;

  const handleNext = () => {
    if (stepFormId) return; // submitted by the step's own form
    if (isLastStep) {
      router.push(trucksHref);
      return;
    }
    goToStep(TRUCK_WIZARD_STEPS[stepIndex + 1]!.key);
  };

  const body = useMemo(() => {
    if (step === "documents" && truckUuid) {
      return (
        <EntityDocumentsStep
          ownerType="trucks"
          ownerUuid={truckUuid}
          emptyOwnerLabel="this truck"
        />
      );
    }

    return (
      <TruckDetailsStep
        onSubmit={handleDetailsSubmit}
        readOnly={Boolean(truckUuid)}
        image={image}
        onImageChange={setImage}
      />
    );
  }, [handleDetailsSubmit, image, step, truckUuid]);

  return (
    <div className="-mx-4 -my-4 flex min-h-0 flex-1 flex-col md:-mx-6 lg:-mx-8 lg:-my-6">
      <header className="relative flex h-[55px] shrink-0 items-center border-b border-line bg-surface px-4">
        <button
          type="button"
          onClick={handleCancel}
          className="flex items-center gap-2 rounded-md text-label transition-colors hover:opacity-80"
        >
          <IconArrowNarrowLeft className="size-6" />
          <span className="text-xl leading-8 font-medium">Add truck</span>
        </button>

        <div className="absolute left-1/2 hidden w-full max-w-[708px] -translate-x-1/2 px-4 lg:block">
          <WizardStepBar steps={TRUCK_WIZARD_STEPS} current={step} label="Add truck progress" />
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-4">
        <div className="mx-auto flex min-h-0 w-full max-w-[848px] flex-1 flex-col py-4">
          {/* On narrow viewports the rail can't sit beside the title. */}
          <WizardStepBar
            steps={TRUCK_WIZARD_STEPS}
            current={step}
            label="Add truck progress"
            className="mb-4 max-w-none shrink-0 lg:hidden"
          />

          {/* The form panel fills the space between the header and the footer,
              so the footer never moves and a long form scrolls inside the panel
              rather than pushing the page. Documents is the exception: its
              folder tiles carry their own surface. */}
          {step === "documents" ? (
            <div className="flex min-h-0 flex-1 flex-col">{body}</div>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-line bg-surface-card">
              <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-6 md:px-6">
                {body}
              </div>
            </div>
          )}

          <div className="flex shrink-0 items-center justify-end gap-2 py-4">
            {/* Cancel only guards the first step — past it the truck already
                exists, so there is nothing left to abandon. */}
            {step === "details" ? (
              <Button
                type="button"
                variant="outline"
                onClick={handleCancel}
                className="h-9 w-[100px] cursor-pointer rounded-[10px] border-line shadow-none"
              >
                Cancel
              </Button>
            ) : null}
            {step === "details" && !canCreate ? null : (
              <Button
                type={stepFormId ? "submit" : "button"}
                form={stepFormId ?? undefined}
                onClick={stepFormId ? undefined : handleNext}
                disabled={isPending}
                className="h-9 min-w-[100px] cursor-pointer rounded-[10px] px-4 shadow-none"
              >
                {isPending ? (
                  <Spinner className="size-4" />
                ) : (
                  <>
                    {isLastStep ? "Finish" : "Next"}
                    {isLastStep ? null : <IconArrowNarrowRight className="ml-1.5 size-4" />}
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
