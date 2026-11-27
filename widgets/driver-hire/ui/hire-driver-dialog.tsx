"use client";

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";

import {
  isInSelection,
  useCompanySelection,
  useKnownAccessibleCompanies,
  useScopeKey,
  useSelectedCompanyUuids,
  useSingleCompanyId,
} from "@/shared/tenancy";
import {
  driversKeys,
  useDriverDetailQuery,
  useDriverLastEmploymentQuery,
  useRehireDriverMutation,
  useUpdateDriverMutation,
} from "@/features/drivers";
import { useCreateDriverContractMutation } from "@/features/hr-driver-contracts";
import { useDriverLastSeparationQuery } from "@/features/hr-offboarding";
import { useOnboardingTemplateOptionsQuery } from "@/entities/onboarding-template";
import {
  contractTermsFormValuesToHireTerms,
  driverContractFormValuesToCreate,
} from "@/shared/schemas";
import {
  reassignTitle,
  showApiErrorToast,
  showErrorToast,
  showSuccessToast,
  showWarningToast,
  useReassignConfirm,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";
import { Label } from "@/shared/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Spinner } from "@/shared/ui/components/spinner";
import { Textarea } from "@/shared/ui/components/textarea";
import { EntitySelect } from "@/shared/ui/entity-select";
import {
  ContractStep,
  CONTRACT_FORM_ID,
  contractStepAssignment,
  type ContractStepValues,
} from "@/widgets/create-driver-wizard";

import { LastSeparationCard } from "./last-separation-card";

const OVERRIDE_MIN = 10;

/** The backend's sentence when it wants an override reason. */
const askedOverride = (error: unknown): string | null => {
  if (!isAxiosError(error)) return null;
  const detail = (error.response?.data as { detail?: unknown } | undefined)?.detail;
  return typeof detail === "string" && detail.includes("To re-hire anyway") ? detail : null;
};

export interface HireDriverDialogProps {
  driverUuid: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * `hire` — a contract for a driver of a company (the default). `rehire` — an
   * ex-employee back from the pool: a new stint at the chosen company, a
   * pending contract and an onboarding run (`POST /hr/drivers/{uuid}/rehire`).
   */
  mode?: "hire" | "rehire";
}

/**
 * Hire — the Add-driver wizard's Contract step (Figma 1296:93835) in a modal,
 * for a driver record that already exists but has no active contract.
 *
 * The step is reused whole rather than re-drawn: hiring and step 2 of the
 * wizard write the same contract with the same fields, the same derived rate
 * type and the same optional truck / trailer / dispatcher assignment. Two
 * copies of that form would drift the moment either side gained a field.
 *
 * `readOnly` is never passed: unlike the wizard — which re-renders the step
 * after the contract exists and must not open a second one — this dialog is
 * only reachable while the driver has no contract at all.
 *
 * Rehire adds what the rehire endpoint needs on top of the same terms: the
 * company (preset to the last stint's, always sent — the backend's own default
 * would ignore a one-company page) and the onboarding template to re-run.
 */
export function HireDriverDialog({
  driverUuid,
  open,
  onOpenChange,
  mode = "hire",
}: HireDriverDialogProps) {
  const isRehire = mode === "rehire";
  const { data: driver } = useDriverDetailQuery(driverUuid);
  const { mutateAsync: createContract, isPending: isCreatingContract } =
    useCreateDriverContractMutation();
  const { mutateAsync: rehireDriver, isPending: isRehiring } = useRehireDriverMutation();
  const { mutateAsync: updateDriver, isPending: isAssigning } = useUpdateDriverMutation();
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const { reassign, dialog: reassignDialog } = useReassignConfirm();

  // Rehire target: the operator's pick, else the last stint's company when the
  // page's selection holds it, else the page's one company.
  const selection = useCompanySelection();
  const accessible = useKnownAccessibleCompanies();
  const selectedCompanyUuids = useSelectedCompanyUuids();
  const singleCompanyId = useSingleCompanyId();
  const { data: lastEmployment } = useDriverLastEmploymentQuery(driverUuid, isRehire && open);
  const { data: templates } = useOnboardingTemplateOptionsQuery(isRehire && open);
  const {
    data: lastSeparation,
    isLoading: isLoadingSeparation,
    isError: separationFailed,
  } = useDriverLastSeparationQuery(driverUuid, isRehire && open);
  // Set when the rehire itself asks: the read failed, or it was out of date.
  const [overrideAsked, setOverrideAsked] = useState<string | null>(null);
  const needsOverride = lastSeparation?.needs_override === true || overrideAsked !== null;
  const lastCompanyUuid = lastEmployment?.company.uuid ?? null;
  const [pickedCompanyUuid, setPickedCompanyUuid] = useState<string | null>(null);
  const [templateUuid, setTemplateUuid] = useState("");
  const [rehireAttempted, setRehireAttempted] = useState(false);
  const [overrideReason, setOverrideReason] = useState("");
  // Every opening starts from the defaults again.
  useEffect(() => {
    if (open) return;
    setPickedCompanyUuid(null);
    setTemplateUuid("");
    setRehireAttempted(false);
    setOverrideReason("");
    setOverrideAsked(null);
  }, [open]);
  const rehireCompanyUuid =
    pickedCompanyUuid ??
    (lastCompanyUuid && isInSelection(lastCompanyUuid, selection, accessible)
      ? lastCompanyUuid
      : singleCompanyId);

  const isSaving = isCreatingContract || isRehiring || isAssigning;
  const overrideShort = needsOverride && overrideReason.trim().length < OVERRIDE_MIN;
  const driverName = driver?.full_name?.trim() || "driver";

  const finishHire = (message: string, tone: "success" | "warning" = "success") => {
    // The driver's own record changes too — `has_active_contract` flips and
    // `employment_status` is derived from the contract — so the whole drivers
    // root goes (the detail key sits under it). This is also what swaps Hire
    // for Terminate driver in the ⋮ menu.
    void queryClient.invalidateQueries({ queryKey: driversKeys.all(scopeKey) });

    onOpenChange(false);
    if (tone === "warning") showWarningToast(message);
    else showSuccessToast(message);
  };

  // Same two writes the wizard's contract step makes, in the same order — the
  // contract (or, on rehire, the stint + contract + onboarding) first.
  const handleSubmit = async (values: ContractStepValues) => {
    if (isRehire) {
      setRehireAttempted(true);
      if (isLoadingSeparation || !rehireCompanyUuid || !templateUuid || overrideShort) return;
    }
    const verb = isRehire ? "rehired" : "hired";
    try {
      if (isRehire && rehireCompanyUuid) {
        await rehireDriver({
          driverUuid,
          data: {
            company_uuid: rehireCompanyUuid,
            onboarding_template_uuid: templateUuid,
            contract: contractTermsFormValuesToHireTerms(values),
            ...(needsOverride ? { override_reason: overrideReason.trim() } : {}),
          },
        });
      } else {
        await createContract(
          driverContractFormValuesToCreate({ ...values, driver_uuid: driverUuid }),
        );
      }
    } catch (error) {
      const asked = isRehire ? askedOverride(error) : null;
      if (asked) {
        setOverrideAsked(asked);
        showErrorToast(asked);
        return;
      }
      // 403 (an inaccessible company, or another company without
      // `driver:assign`) and 422 carry the backend's sentence.
      showApiErrorToast(error, `Could not ${isRehire ? "rehire" : "hire"} the driver.`);
      return;
    }

    // From here the driver IS hired and this dialog is gone for a hired driver,
    // so every outcome finishes — a resubmit would only fail on a second
    // contract / stint. Only what was actually picked goes out.
    const assignment = contractStepAssignment(values);
    if (Object.keys(assignment).length === 0) {
      finishHire(`${driverName} was ${verb}`);
      return;
    }
    try {
      const assigned = await reassign(
        (override) => updateDriver({ uuid: driverUuid, data: { ...assignment, override } }),
        reassignTitle({
          truck: assignment.current_truck_uuid,
          trailer: assignment.current_trailer_uuid,
        }),
      );
      finishHire(
        assigned
          ? `${driverName} was ${verb}`
          : `${driverName} was ${verb} — equipment left with its current driver`,
      );
    } catch (error) {
      // The assignment PATCH alone failed (a unit / dispatcher the backend
      // refused): say the hire landed, then why the assignment did not.
      finishHire(`${driverName} was ${verb} — the assignment could not be saved`, "warning");
      showApiErrorToast(error, "Could not save the assignment.");
    }
  };

  return (
    <>
      {reassignDialog}
      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && isSaving) return;
          onOpenChange(nextOpen);
        }}
      >
        <DialogContent
          showCloseButton={false}
          aria-describedby={undefined}
          className="flex max-h-[85vh] flex-col gap-0 rounded-3xl p-0 sm:max-w-[560px]"
        >
          <div className="flex h-[54px] shrink-0 items-center justify-between border-b border-line px-4 py-3">
            <DialogTitle className="text-xl leading-8 font-medium text-label">
              {isRehire ? "Rehire" : "Hire"}
            </DialogTitle>
            <DialogClose
              disabled={isSaving}
              className="text-base leading-5 font-medium text-status-red outline-none disabled:opacity-60"
            >
              Close
            </DialogClose>
          </div>

          {/* The step is a tall form plus the charges list, so it scrolls inside
            the modal and the footer stays put — same arrangement the wizard
            uses between its header and its Next button. */}
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6">
            {isRehire ? (
              <div className="mb-6 flex flex-col gap-4">
                {lastSeparation ? <LastSeparationCard separation={lastSeparation} /> : null}
                {separationFailed && !needsOverride ? (
                  <p className="text-xs text-label-secondary">
                    Couldn&apos;t load the last separation. If a re-hire needs a reason, you&apos;ll
                    be asked for it.
                  </p>
                ) : null}
                {needsOverride ? (
                  <div className="grid gap-2">
                    {(lastSeparation?.override_message ?? overrideAsked) ? (
                      <p className="text-sm text-label">
                        {lastSeparation?.override_message ?? overrideAsked}
                      </p>
                    ) : null}
                    <Label htmlFor="rehire-override-reason">
                      Why re-hire anyway? <span className="text-destructive">*</span>
                    </Label>
                    <Textarea
                      id="rehire-override-reason"
                      rows={2}
                      value={overrideReason}
                      onChange={(e) => setOverrideReason(e.target.value)}
                    />
                    {rehireAttempted && overrideShort ? (
                      <p className="text-sm text-destructive">
                        Use at least {OVERRIDE_MIN} characters.
                      </p>
                    ) : null}
                  </div>
                ) : null}
                <div className="grid gap-2">
                  <Label>
                    Company <span className="text-destructive">*</span>
                  </Label>
                  <EntitySelect
                    entityType="company"
                    value={rehireCompanyUuid}
                    onChange={setPickedCompanyUuid}
                    params={{ only: selectedCompanyUuids ?? undefined }}
                    placeholder="Choose a company"
                  />
                  {rehireAttempted && !rehireCompanyUuid ? (
                    <p className="text-sm text-destructive">Choose a company</p>
                  ) : (
                    <p className="text-xs text-label-secondary">
                      The new employment, the contract and the onboarding run are created here.
                    </p>
                  )}
                </div>
                <div className="grid gap-2">
                  <Label>
                    Onboarding template <span className="text-destructive">*</span>
                  </Label>
                  <Select value={templateUuid || undefined} onValueChange={setTemplateUuid}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select an onboarding template" />
                    </SelectTrigger>
                    <SelectContent>
                      {(templates ?? []).map((template) => (
                        <SelectItem key={template.uuid} value={template.uuid}>
                          {template.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {rehireAttempted && !templateUuid ? (
                    <p className="text-sm text-destructive">Select an onboarding template</p>
                  ) : null}
                </div>
              </div>
            ) : null}
            <ContractStep
              driverUuid={driverUuid}
              onSubmit={handleSubmit}
              // A rehired pool driver's units come from the company they join.
              companyUuid={isRehire ? rehireCompanyUuid : undefined}
            />
          </div>

          <div className="flex shrink-0 justify-end gap-2 border-t border-line p-4">
            <Button
              type="submit"
              form={CONTRACT_FORM_ID}
              disabled={isSaving || isLoadingSeparation}
            >
              {isSaving ? <Spinner className="me-2 size-4" aria-hidden /> : null}
              {isRehire ? "Rehire" : "Hire"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
