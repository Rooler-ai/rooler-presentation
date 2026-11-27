"use client";

import { useCallback, useMemo } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import { useSingleCompanyId, withCompanyUuid } from "@/shared/tenancy";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { showApiErrorToast, showSuccessToast, useScopedRouter, WizardStepBar } from "@/shared/ui";
import { IconArrowNarrowLeft, IconArrowNarrowRight } from "@/shared/ui/icons";

import { useCreateVendorMutation } from "@/features/vendors";
import { EntityDocumentsStep } from "@/widgets/entity-documents-step";
import { createVendorFormValuesToRequest } from "../lib/create-vendor-form-mapper";
import type { VendorDetailsFormValues } from "../model/details-form-schema";
import { DetailsStep, DETAILS_FORM_ID } from "./details-step";
import {
  VENDOR_WIZARD_STEPS,
  vendorWizardStepIndex,
  isVendorWizardStep,
  type VendorWizardStep,
} from "../model/wizard-steps";

/**
 * Add vendor — a two-step wizard on its own route, mirroring the Add-driver
 * wizard (`widgets/create-driver-wizard`): details first, documents second.
 *
 * Step and created-vendor uuid live in the URL: finishing step 1 creates the
 * vendor, so a reload or a shared link must not lose which vendor is being
 * set up — and must not create a second one.
 */
export function CreateVendorWizard() {
  const router = useScopedRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const { mutateAsync: createVendor, isPending: isCreatingVendor } = useCreateVendorMutation();
  const singleCompanyId = useSingleCompanyId();

  const stepParam = searchParams.get("step");
  const vendorUuid = searchParams.get("vendor");
  // A later step only means something once the vendor exists — a hand-typed
  // or stale `?step=documents` falls back to the start rather than claiming
  // the record was already created.
  const step: VendorWizardStep =
    isVendorWizardStep(stepParam) && (stepParam === "details" || vendorUuid)
      ? stepParam
      : "details";

  const vendorsHref = "/customers/vendors";

  const goToStep = useCallback(
    (next: VendorWizardStep, created?: { vendor?: string }) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("step", next);
      if (created?.vendor) params.set("vendor", created.vendor);
      router.replace(`${pathname}?${params.toString()}`);
    },
    [pathname, router, searchParams],
  );

  const handleCancel = () => router.push(vendorsHref);

  const handleDetailsSubmit = useCallback(
    async (values: VendorDetailsFormValues) => {
      // Re-submitting an already-created vendor would provision a duplicate
      // WorkOS user; the step is read-only once the uuid exists, and this is
      // the belt to that suspenders.
      if (vendorUuid) {
        goToStep("documents");
        return;
      }

      try {
        // The vendor is org-owned; `company_uuid` is the login's company and
        // travels only while a login is provisioned — and, per the M7 rule,
        // only when it is not the one company the page is scoped to.
        const created = await createVendor(
          withCompanyUuid(
            createVendorFormValuesToRequest(values),
            values.create_login ? values.company_uuid : null,
            singleCompanyId,
          ),
        );
        showSuccessToast("Vendor created");
        goToStep("documents", { vendor: created.uuid });
      } catch (error) {
        showApiErrorToast(error, "Could not create the vendor.");
      }
    },
    [createVendor, vendorUuid, goToStep, singleCompanyId],
  );

  const stepIndex = vendorWizardStepIndex(step);
  const isLastStep = stepIndex === VENDOR_WIZARD_STEPS.length - 1;
  const isPending = isCreatingVendor;

  // The details step owns a form submit through it; documents just advances.
  const stepFormId = step === "details" ? DETAILS_FORM_ID : null;

  const handleNext = () => {
    if (stepFormId) return; // submitted by the step's own form
    if (isLastStep) {
      router.push(vendorsHref);
      return;
    }
    goToStep(VENDOR_WIZARD_STEPS[stepIndex + 1]!.key);
  };

  const body = useMemo(() => {
    if (step === "details") {
      return <DetailsStep onSubmit={handleDetailsSubmit} readOnly={Boolean(vendorUuid)} />;
    }

    if (step === "documents" && vendorUuid) {
      return (
        <EntityDocumentsStep
          ownerType="vendors"
          ownerUuid={vendorUuid}
          emptyOwnerLabel="this vendor"
        />
      );
    }

    return null;
  }, [handleDetailsSubmit, step, vendorUuid]);

  return (
    <div className="-mx-4 -my-4 flex min-h-0 flex-1 flex-col md:-mx-6 lg:-mx-8 lg:-my-6">
      <header className="relative flex h-[55px] shrink-0 items-center border-b border-line bg-surface px-4">
        <button
          type="button"
          onClick={handleCancel}
          className="flex items-center gap-2 rounded-md text-label transition-colors hover:opacity-80"
        >
          <IconArrowNarrowLeft className="size-6" />
          <span className="text-xl leading-8 font-medium">Add vendor</span>
        </button>

        <div className="absolute left-1/2 hidden w-full max-w-[708px] -translate-x-1/2 px-4 lg:block">
          <WizardStepBar steps={VENDOR_WIZARD_STEPS} current={step} label="Add vendor progress" />
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-4">
        <div className="mx-auto flex min-h-0 w-full max-w-[848px] flex-1 flex-col py-4">
          {/* On narrow viewports the rail can't sit beside the title. */}
          <WizardStepBar
            steps={VENDOR_WIZARD_STEPS}
            current={step}
            label="Add vendor progress"
            className="mb-4 max-w-none shrink-0 lg:hidden"
          />

          {/* Documents is the exception: its folder tiles carry their own
              surface, so there is no grey panel to fill — same rule as the
              driver wizard's own Documents step. */}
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
            {/* Cancel only guards the first step — past it the vendor already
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
          </div>
        </div>
      </div>
    </div>
  );
}
