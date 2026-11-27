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
  createTrailerFormValuesToRequest,
  useCreateTrailerMutation,
  useUploadTrailerImageMutation,
} from "@/features/trailers";
import { useCreateCompanyTarget } from "@/widgets/create-truck-wizard";
import { EntityDocumentsStep } from "@/widgets/entity-documents-step";
import {
  TrailerDetailsStep,
  TRAILER_DETAILS_FORM_ID,
  type TrailerDetailsStepProps,
} from "./trailer-details-step";
import {
  TRAILER_WIZARD_STEPS,
  isTrailerWizardStep,
  trailerWizardStepIndex,
  type TrailerWizardStep,
} from "../model/wizard-steps";

/**
 * Add Trailer (Figma 2033:163358) — a two-step wizard on its own route rather
 * than the old side drawer, because Documents is a full screen of its own. The
 * same shell as Add truck.
 *
 * Step and created-trailer uuid live in the URL: finishing step 1 creates the
 * trailer and step 2 uploads against that same record, so a reload or a shared
 * link must not lose which trailer is being set up — and must not create a
 * second one.
 *
 * Under several selected companies step 1 also asks which company the trailer
 * is assigned to (or the pool); a company outside the current `?company=` list
 * is added to it before step 2 (see the truck wizard).
 */
export function CreateTrailerWizard() {
  const router = useScopedRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // Step 1 is the only create — step 2 uploads against an existing record.
  const canCreate = useCan(PERMISSIONS.TRAILER_CREATE);
  const company = useCreateCompanyTarget();

  const { mutateAsync: createTrailer, isPending: isCreating } = useCreateTrailerMutation();
  const { mutateAsync: uploadImage, isPending: isUploadingImage } = useUploadTrailerImageMutation();

  // The photo is its own call — `TrailerCreate` carries no image — so it is
  // held here until step 1 produces a uuid to upload it against.
  const [image, setImage] = useState<File | null>(null);

  const stepParam = searchParams.get("step");
  const trailerUuid = searchParams.get("trailer");
  // A later step only means something once the trailer exists — a hand-typed or
  // stale `?step=documents` falls back to the start rather than claiming the
  // record was already created.
  const step: TrailerWizardStep =
    isTrailerWizardStep(stepParam) && (stepParam === "details" || trailerUuid)
      ? stepParam
      : "details";

  const trailersHref = "/fleet/trailers";

  const goToStep = useCallback(
    (next: TrailerWizardStep, created?: { trailer?: string; companyParam?: string }) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("step", next);
      if (created?.trailer) params.set("trailer", created.trailer);
      // The widened selection rides the same replace — the Documents step
      // already runs under a selection that contains the trailer.
      if (created?.companyParam) params.set(COMPANY_PARAM, created.companyParam);
      router.replace(`${pathname}?${params.toString()}`);
    },
    [pathname, router, searchParams],
  );

  const handleCancel = () => router.push(trailersHref);

  const handleDetailsSubmit = useCallback<TrailerDetailsStepProps["onSubmit"]>(
    async (values, { setError }) => {
      // Re-submitting an already-created trailer would open a duplicate record;
      // the step is read-only once the uuid exists, and this is the belt to
      // that suspenders.
      if (trailerUuid) {
        goToStep("documents");
        return;
      }

      const target = company.resolve(values.company_uuid);
      try {
        const created = await createTrailer(createTrailerFormValuesToRequest(values, target));
        showSuccessToast("Trailer created");
        // Widening the selection is a change the user did not ask for — say so.
        const widened = company.widen(target);
        if (widened) showSuccessToast(`${widened.companyName} added to your selection`);

        // The trailer exists either way — a failed photo is reported and the
        // wizard moves on rather than stranding the operator on a step whose
        // record was already written. The photo stays editable on the trailer.
        if (image) {
          try {
            await uploadImage({ uuid: created.uuid, image });
          } catch (error) {
            showErrorToast(`Trailer created, but the photo failed: ${getErrorMessage(error)}`);
          }
        }

        goToStep("documents", { trailer: created.uuid, companyParam: widened?.companyParam });
      } catch (error) {
        // A "needs exactly one company" 422 belongs on the company field; every
        // other refusal (a duplicate number — unique per organization now — or
        // a missing `trailer:assign`) is the backend's sentence, toasted as is.
        if (!setCompanyChoiceError(error, setError)) {
          showApiErrorToast(error, "Could not create the trailer.");
        }
      }
    },
    [company, createTrailer, goToStep, image, trailerUuid, uploadImage],
  );

  const stepIndex = trailerWizardStepIndex(step);
  const isLastStep = stepIndex === TRAILER_WIZARD_STEPS.length - 1;
  // Step 1 can run two calls back to back; the footer stays busy for both.
  const isPending = isCreating || isUploadingImage;

  // Only step 1 owns a form submit; Documents uploads as it goes, so its Finish
  // just leaves the wizard.
  const stepFormId = step === "details" ? TRAILER_DETAILS_FORM_ID : null;

  const handleNext = () => {
    if (stepFormId) return; // submitted by the step's own form
    if (isLastStep) {
      router.push(trailersHref);
      return;
    }
    goToStep(TRAILER_WIZARD_STEPS[stepIndex + 1]!.key);
  };

  const body = useMemo(() => {
    if (step === "documents" && trailerUuid) {
      return (
        <EntityDocumentsStep
          ownerType="trailers"
          ownerUuid={trailerUuid}
          emptyOwnerLabel="this trailer"
        />
      );
    }

    return (
      <TrailerDetailsStep
        onSubmit={handleDetailsSubmit}
        readOnly={Boolean(trailerUuid)}
        image={image}
        onImageChange={setImage}
      />
    );
  }, [handleDetailsSubmit, image, step, trailerUuid]);

  return (
    <div className="-mx-4 -my-4 flex min-h-0 flex-1 flex-col md:-mx-6 lg:-mx-8 lg:-my-6">
      <header className="relative flex h-[55px] shrink-0 items-center border-b border-line bg-surface px-4">
        <button
          type="button"
          onClick={handleCancel}
          className="flex items-center gap-2 rounded-md text-label transition-colors hover:opacity-80"
        >
          <IconArrowNarrowLeft className="size-6" />
          <span className="text-xl leading-8 font-medium">Add Trailer</span>
        </button>

        <div className="absolute left-1/2 hidden w-full max-w-[708px] -translate-x-1/2 px-4 lg:block">
          <WizardStepBar steps={TRAILER_WIZARD_STEPS} current={step} label="Add Trailer progress" />
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-4">
        <div className="mx-auto flex min-h-0 w-full max-w-[848px] flex-1 flex-col py-4">
          {/* On narrow viewports the rail can't sit beside the title. */}
          <WizardStepBar
            steps={TRAILER_WIZARD_STEPS}
            current={step}
            label="Add Trailer progress"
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
            {/* Cancel only guards the first step — past it the trailer already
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
