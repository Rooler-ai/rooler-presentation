"use client";

import { useCallback, useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { isPoolAsset } from "@/shared/lib";
import { COMPANY_PARAM } from "@/shared/tenancy";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Spinner } from "@/shared/ui/components/spinner";
import {
  ConfirmDialog,
  reassignTitle,
  setCompanyChoiceError,
  showApiErrorToast,
  showSuccessToast,
  useReassignConfirm,
  WizardStepBar,
  useScopedRouter,
} from "@/shared/ui";
import { IconArrowNarrowLeft, IconArrowNarrowRight } from "@/shared/ui/icons";
import { driverContractFormValuesToCreate } from "@/shared/schemas";

import {
  createDriverFormValuesToRequest,
  useCreateDriverMutation,
  useDriverDetailQuery,
  useUpdateDriverMutation,
} from "@/features/drivers";
import { useCreateDriverContractMutation } from "@/features/hr-driver-contracts";
import { useCreateCompanyTarget } from "@/widgets/create-truck-wizard";
import { EntityDocumentsStep } from "@/widgets/entity-documents-step";
import { ContractStep, CONTRACT_FORM_ID, type ContractStepValues } from "./contract-step";
import { FuelCardStep, FUEL_CARD_FORM_ID } from "./fuel-card-step";
import {
  PersonalDetailsStep,
  PERSONAL_DETAILS_FORM_ID,
  type PersonalDetailsStepProps,
} from "./personal-details-step";
import {
  DRIVER_WIZARD_STEPS,
  driverWizardStepIndex,
  isDriverWizardStep,
  type DriverWizardStep,
} from "../model/wizard-steps";
import { contractStepAssignment } from "../model/contract-assignment";

/**
 * Add driver (Figma 1246:81985) — a four-step wizard on its own route rather
 * than the old modal, because the later steps (contract, documents, fuel card)
 * are full screens of their own.
 *
 * Step and created-driver uuid live in the URL: finishing step 1 creates the
 * driver, and every step after it patches that same record, so a reload or a
 * shared link must not lose which driver is being set up — and must not create
 * a second one.
 *
 * Under several selected companies step 1 also asks which company the driver is
 * hired into (or the pool); a company outside the current `?company=` list is
 * added to it before step 2, or the later steps' writes would 404. A pool
 * driver has no employer to hold a contract or equipment at (the contract
 * routes 400 on them), so the Contract step is skipped for one.
 */
export function CreateDriverWizard() {
  const router = useScopedRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const company = useCreateCompanyTarget();

  const { mutateAsync: createDriver, isPending: isCreatingDriver } = useCreateDriverMutation();
  const { mutateAsync: updateDriver, isPending: isAssigning } = useUpdateDriverMutation();
  const { mutateAsync: createContract, isPending: isCreatingContract } =
    useCreateDriverContractMutation();
  const { reassign, dialog: reassignDialog } = useReassignConfirm();

  const stepParam = searchParams.get("step");
  const driverUuid = searchParams.get("driver");
  const contractUuid = searchParams.get("contract");
  // A later step only means something once the driver exists — a hand-typed or
  // stale `?step=contract` falls back to the start rather than claiming the
  // account was already created.
  const step: DriverWizardStep =
    isDriverWizardStep(stepParam) && (stepParam === "personal" || driverUuid)
      ? stepParam
      : "personal";

  const driversHref = "/hr/drivers";
  /**
   * Where Finish lands: the driver that was just set up, not the list it came
   * from. Deliberately carries no `?from=` — the detail page falls back to the
   * drivers list, and a back-link into a wizard that has already run would take
   * the operator back into a read-only shell of their own finished work.
   */
  const createdDriverHref = driverUuid ? `${driversHref}/${driverUuid}` : driversHref;

  /**
   * `replace`, not `push`: the wizard is done, so it should leave the history
   * stack rather than sit one Back press behind the new driver's page.
   */
  const finish = useCallback(() => {
    router.replace(createdDriverHref);
  }, [router, createdDriverHref]);

  const goToStep = useCallback(
    (
      next: DriverWizardStep,
      created?: { driver?: string; contract?: string; companyParam?: string },
    ) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("step", next);
      if (created?.driver) params.set("driver", created.driver);
      if (created?.contract) params.set("contract", created.contract);
      // The widened selection rides the same replace — every later step (and
      // the Finish target) already runs under a selection containing the driver.
      if (created?.companyParam) params.set(COMPANY_PARAM, created.companyParam);
      router.replace(`${pathname}?${params.toString()}`);
    },
    [pathname, router, searchParams],
  );

  const handleCancel = () => router.push(driversHref);

  /**
   * Leave the driver contract-less and move on.
   *
   * The driver already exists by this point — step 1 created them — so this
   * abandons the contract, not the driver. The cost is spelled out in the
   * confirm rather than discovered later, and it is steeper than it looks:
   * `has_active_contract` is what `employment_status` is derived from
   * ("inactive if none"), and both boards return active drivers only. So a
   * contract-less driver is absent from the live board and the gross board
   * entirely — not merely flagged on them.
   */
  const skipContract = useCallback(() => {
    setSkipContractOpen(false);
    goToStep("documents");
  }, [goToStep]);

  const handlePersonalSubmit = useCallback<PersonalDetailsStepProps["onSubmit"]>(
    async (values, { setError }) => {
      // Re-submitting an already-created driver would provision a duplicate
      // WorkOS user; the step is read-only once the uuid exists, and this is
      // the belt to that suspenders.
      if (driverUuid) {
        goToStep("contract");
        return;
      }

      const target = company.resolve(values.company_uuid);
      try {
        const created = await createDriver(createDriverFormValuesToRequest(values, target));
        showSuccessToast("Driver created");
        // Widening the selection is a change the user did not ask for — say so.
        const widened = company.widen(target);
        if (widened) showSuccessToast(`${widened.companyName} added to your selection`);
        goToStep("contract", { driver: created.uuid, companyParam: widened?.companyParam });
      } catch (error) {
        // A "needs exactly one company" 422 belongs on the company field; every
        // other refusal (a second driver record for the same person is a 409, a
        // missing `driver:assign` a 403) is the backend's sentence, toasted as is.
        if (!setCompanyChoiceError(error, setError)) {
          showApiErrorToast(error, "Could not create the driver.");
        }
      }
    },
    [company, createDriver, driverUuid, goToStep],
  );

  const handleContractSubmit = useCallback(
    async (values: ContractStepValues) => {
      if (!driverUuid) return;

      // The contract is written once — a second submit would open a second
      // contract for the same driver rather than editing the first. The
      // assignment is not: it lives on the driver and stays editable, so it
      // goes out on every pass.
      let savedContractUuid = contractUuid ?? undefined;
      if (!savedContractUuid) {
        try {
          const created = await createContract(
            driverContractFormValuesToCreate({ ...values, driver_uuid: driverUuid }),
          );
          savedContractUuid = created.driver_contract.uuid;
          showSuccessToast("Contract created");
        } catch (error) {
          showApiErrorToast(error, "Could not save the contract.");
          return;
        }
      }

      // Stay on the step to fix the assignment, but remember the contract just
      // written so the next submit doesn't open a second one.
      const stayOnStep = () => {
        if (savedContractUuid !== contractUuid) {
          goToStep("contract", { contract: savedContractUuid });
        }
      };

      // Only what was actually picked (shared with the Hire dialog).
      const assignment = contractStepAssignment(values);
      if (Object.keys(assignment).length > 0) {
        try {
          const assigned = await reassign(
            (override) => updateDriver({ uuid: driverUuid, data: { ...assignment, override } }),
            reassignTitle({
              truck: assignment.current_truck_uuid,
              trailer: assignment.current_trailer_uuid,
            }),
          );
          if (!assigned) {
            stayOnStep();
            return;
          }
        } catch (error) {
          showApiErrorToast(error, "Could not save the assignment.");
          stayOnStep();
          return;
        }
      }

      goToStep("documents", { contract: savedContractUuid });
    },
    [contractUuid, createContract, driverUuid, goToStep, reassign, updateDriver],
  );

  // Only the uuid survives a reload, so the driver's record is read back rather
  // than remembered: the Contract step needs to know whether they are in the
  // pool, the fuel-card step puts their name on its holder select.
  const { data: createdDriver, isLoading: isCreatedDriverLoading } = useDriverDetailQuery(
    driverUuid,
    { enabled: step !== "personal" },
  );
  const driverName = createdDriver?.full_name ?? undefined;
  // A pool driver cannot take a contract or equipment — the step has nothing
  // to save, so Next simply moves on (and there is nothing to "skip").
  const isPoolDriver = isPoolAsset(createdDriver);
  // While the record is still loading the step is undecided: the body shows a
  // skeleton (same condition), so the footer must not point at a contract form
  // that is not mounted.
  const contractReady = Boolean(createdDriver) || !isCreatedDriverLoading;

  // Set by the fuel-card step: with a card started or picked, Finish becomes
  // "Save card and Finish" and routes through that step's own submit. Both are
  // plain setters, so a repeat report with the same value is a no-op.
  const [skipContractOpen, setSkipContractOpen] = useState(false);
  const [hasCardDraft, setHasCardDraft] = useState(false);
  const [isSavingCard, setIsSavingCard] = useState(false);
  const [canSaveCard, setCanSaveCard] = useState(true);

  const stepIndex = driverWizardStepIndex(step);
  const isLastStep = stepIndex === DRIVER_WIZARD_STEPS.length - 1;
  const isPending = isCreatingDriver || isCreatingContract || isAssigning || isSavingCard;

  // Each writing step needs its own permission; a step whose record already
  // exists (re-visited after a reload) only advances, so it stays clickable.
  const canCreateDriver = useCan(PERMISSIONS.DRIVER_CREATE);
  const canCreateContract = useCan(PERMISSIONS.DRIVER_CONTRACTS_CREATE);
  const canSubmitStep =
    step === "personal" && !driverUuid
      ? canCreateDriver
      : step === "contract" && !contractUuid
        ? canCreateContract
        : true;

  // Steps that own a form submit through it; the rest just advance. The fuel
  // card is optional, so its form is only wired up once there is a card to
  // save — otherwise the footer stays a plain Finish.
  const stepFormId =
    step === "personal"
      ? PERSONAL_DETAILS_FORM_ID
      : step === "contract" && contractReady && !isPoolDriver
        ? CONTRACT_FORM_ID
        : step === "fuel-card" && hasCardDraft
          ? FUEL_CARD_FORM_ID
          : null;

  const handleNext = () => {
    if (stepFormId) return; // submitted by the step's own form
    if (isLastStep) {
      finish();
      return;
    }
    goToStep(DRIVER_WIZARD_STEPS[stepIndex + 1]!.key);
  };

  const body = useMemo(() => {
    if (step === "personal") {
      return <PersonalDetailsStep onSubmit={handlePersonalSubmit} readOnly={Boolean(driverUuid)} />;
    }

    if (step === "contract" && driverUuid) {
      if (isPoolDriver) {
        return (
          <div className="flex min-h-[240px] flex-col items-center justify-center gap-1 text-center">
            <p className="text-base font-semibold text-label">In the unassigned pool</p>
            <p className="max-w-md text-sm text-label-secondary">
              A contract, a truck, a trailer and a dispatcher are company work — assign this driver
              to a company from their page first. Next moves on to Documents.
            </p>
          </div>
        );
      }
      // Whether the step applies is only known once the record is back.
      if (!createdDriver && isCreatedDriverLoading) {
        return (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-[50px] w-full rounded-xl" />
            <Skeleton className="h-[50px] w-full rounded-xl" />
            <Skeleton className="h-[50px] w-2/3 rounded-xl" />
          </div>
        );
      }
      return (
        <ContractStep
          driverUuid={driverUuid}
          onSubmit={handleContractSubmit}
          readOnly={Boolean(contractUuid)}
        />
      );
    }

    if (step === "documents" && driverUuid) {
      return (
        <EntityDocumentsStep
          ownerType="drivers"
          ownerUuid={driverUuid}
          emptyOwnerLabel="this driver"
        />
      );
    }

    if (step === "fuel-card" && driverUuid) {
      return (
        <FuelCardStep
          driverUuid={driverUuid}
          driverName={driverName}
          onSaved={finish}
          onDraftChange={setHasCardDraft}
          onSavingChange={setIsSavingCard}
          onCanSaveChange={setCanSaveCard}
        />
      );
    }

    const label = DRIVER_WIZARD_STEPS[stepIndex]?.label ?? "This step";
    return (
      <div className="flex min-h-[240px] flex-col items-center justify-center gap-1 text-center">
        <p className="text-base font-semibold text-label">{label} — soon</p>
        <p className="text-sm text-label-secondary">
          This step isn&apos;t built yet. The driver has been created — Finish opens their page,
          where the rest can be filled in.
        </p>
      </div>
    );
  }, [
    contractUuid,
    createdDriver,
    driverName,
    driverUuid,
    finish,
    handleContractSubmit,
    handlePersonalSubmit,
    isCreatedDriverLoading,
    isPoolDriver,
    step,
    stepIndex,
  ]);

  return (
    <div className="-mx-4 -my-4 flex min-h-0 flex-1 flex-col md:-mx-6 lg:-mx-8 lg:-my-6">
      <header className="relative flex h-[55px] shrink-0 items-center border-b border-line bg-surface px-4">
        <button
          type="button"
          onClick={handleCancel}
          className="flex items-center gap-2 rounded-md text-label transition-colors hover:opacity-80"
        >
          <IconArrowNarrowLeft className="size-6" />
          <span className="text-xl leading-8 font-medium">Add driver</span>
        </button>

        <div className="absolute left-1/2 hidden w-full max-w-[708px] -translate-x-1/2 px-4 lg:block">
          <WizardStepBar steps={DRIVER_WIZARD_STEPS} current={step} label="Add driver progress" />
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-4">
        <div className="mx-auto flex min-h-0 w-full max-w-[848px] flex-1 flex-col py-4">
          {/* On narrow viewports the rail can't sit beside the title. */}
          <WizardStepBar
            steps={DRIVER_WIZARD_STEPS}
            current={step}
            label="Add driver progress"
            className="mb-4 max-w-none shrink-0 lg:hidden"
          />

          {/* Every step's panel fills the space between the header and the
              footer (Figma draws it full-height on all four), so the footer
              never moves and a long form scrolls inside the panel rather than
              pushing the page. Documents is the exception: its folder tiles
              carry their own surface, so there is no grey panel to fill. */}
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
            {/* Cancel only guards the first step — past it the driver already
                exists, so there is nothing left to abandon. */}
            {step === "personal" ? (
              <Button
                type="button"
                variant="outline"
                onClick={handleCancel}
                className="h-9 w-[100px] cursor-pointer rounded-[10px] border-line shadow-none"
              >
                Cancel
              </Button>
            ) : null}
            {/* A contract can be written later from the driver's HR tab, so the
                step is skippable — but not silently: without one the driver is
                inactive, which keeps them off both boards entirely. Hidden once
                a contract exists, where there is nothing left to skip. */}
            {step === "contract" && !contractUuid && !isPoolDriver ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setSkipContractOpen(true)}
                disabled={isPending}
                className="h-9 cursor-pointer rounded-[10px] border-line px-4 shadow-none"
              >
                Skip for now
              </Button>
            ) : null}
            <Button
              type={stepFormId ? "submit" : "button"}
              form={stepFormId ?? undefined}
              onClick={stepFormId ? undefined : handleNext}
              disabled={
                isPending ||
                !canSubmitStep ||
                (step === "contract" && !contractReady) ||
                (stepFormId === FUEL_CARD_FORM_ID && !canSaveCard)
              }
              className="h-9 min-w-[100px] cursor-pointer rounded-[10px] px-4 shadow-none"
            >
              {isPending ? (
                <Spinner className="size-4" />
              ) : (
                <>
                  {isLastStep ? (hasCardDraft ? "Save card and Finish" : "Finish") : "Next"}
                  {isLastStep ? null : <IconArrowNarrowRight className="ml-1.5 size-4" />}
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={skipContractOpen}
        onOpenChange={setSkipContractOpen}
        variant="default"
        title="Create this driver without a contract?"
        description={
          <>
            The driver is already created and can be edited any time. Until a contract exists their
            employment status is inactive, and both boards list active drivers only — so:
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>
                They will <strong>not appear on the live board or the gross board at all</strong>.
              </li>
              <li>
                They <strong>cannot be assigned to a load or trip</strong> — the driver pickers list
                them but will not let them be selected.
              </li>
              <li>
                A payroll run generated for them produces a settlement with{" "}
                <strong>no load pay</strong>.
              </li>
            </ul>
            <span className="mt-2 block">
              Adding the contract later — from the driver&apos;s HR tab — brings them onto both
              boards.
            </span>
          </>
        }
        confirmLabel="Skip the contract"
        cancelLabel="Go back"
        onConfirm={skipContract}
      />

      {reassignDialog}
    </div>
  );
}
