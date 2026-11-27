"use client";

import { useMemo, useState } from "react";

import type { CoverageRead, PolicyRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import type { InsurancePolicyCoverageFormValues } from "@/shared/schemas";
import { ConfirmDialog, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { DetailPageSection } from "@/shared/ui/detail";
import { IconPlus } from "@/shared/ui/icons";

import { usePolicyMutations } from "../../hooks/use-policies";
import type { ConfirmableCoverage } from "../../lib/coverages-form";
import {
  coverageFormToCreate,
  coverageFormToUpdate,
  emptyPolicyCoverageForm,
  policyCoverageToForm,
} from "../../lib/policies-form";
import { CoverageConfirmDialog } from "../coverages/coverage-confirm-dialog";
import { PolicyCoverageDialog } from "./policy-coverage-dialog";
import { PolicyCoveragesGrid, type PolicyCoverageRow } from "./policy-coverages-grid";

/**
 * The policy's coverages: add, edit, remove (each answers the whole policy).
 * A coverage filled in from FMCSA asks a person to confirm it, through the same
 * dialog the Liability tab uses.
 */
export function PolicyCoveragesSection({
  policy,
  canEdit,
}: {
  policy: PolicyRead;
  canEdit: boolean;
}) {
  const canConfirm = useCan(PERMISSIONS.CLAIM_UPDATE);
  const { addCoverage, updateCoverage, removeCoverage } = usePolicyMutations();

  const [draft, setDraft] = useState<{
    values: InsurancePolicyCoverageFormValues;
    coverage: CoverageRead | null;
  } | null>(null);
  const [removing, setRemoving] = useState<CoverageRead | null>(null);
  const [confirming, setConfirming] = useState<ConfirmableCoverage | null>(null);

  const coverages = useMemo(() => policy.coverages ?? [], [policy.coverages]);
  const find = (id: string) => coverages.find((coverage) => coverage.uuid === id);

  const rows: PolicyCoverageRow[] = coverages.map((coverage) => ({
    id: coverage.uuid,
    label: coverage.label,
    limits: coverage.limits,
    deductible: coverage.deductible ?? null,
    scheduleType: coverage.schedule_type ?? null,
    coversUnits: coverage.covers_units ?? null,
    claimsEmail: coverage.claims_email ?? null,
    active: coverage.active,
    note: coverage.needs_confirmation ? (
      <span className="text-xs text-accent-orange">
        Filled in from FMCSA, not confirmed yet.{" "}
        {canConfirm ? (
          <button
            type="button"
            className="underline"
            onClick={() =>
              setConfirming({
                uuid: coverage.uuid,
                kind: coverage.kind,
                claims_email: coverage.claims_email,
                deductible: coverage.deductible,
                insurer_name: policy.insurer_name,
                policy_number: policy.policy_number,
                effective_from: policy.effective_on,
                notes: coverage.notes,
              })
            }
          >
            Confirm
          </button>
        ) : null}
      </span>
    ) : undefined,
  }));

  const onSave = (values: InsurancePolicyCoverageFormValues) => {
    const done = {
      onSuccess: () => {
        showSuccessToast("Coverage saved");
        setDraft(null);
      },
      onError: (error: unknown) => showApiErrorToast(error, "Couldn't save the coverage."),
    };
    if (draft?.coverage) {
      updateCoverage.mutate(
        {
          policyUuid: policy.uuid,
          coverageUuid: draft.coverage.uuid,
          body: coverageFormToUpdate(values, draft.coverage),
        },
        done,
      );
    } else {
      addCoverage.mutate({ policyUuid: policy.uuid, body: coverageFormToCreate(values) }, done);
    }
  };

  const confirmRemove = () => {
    if (!removing) return;
    removeCoverage.mutate(
      { policyUuid: policy.uuid, coverageUuid: removing.uuid },
      {
        onSuccess: () => {
          showSuccessToast("Coverage removed");
          setRemoving(null);
        },
        onError: (error) => showApiErrorToast(error, "Couldn't remove the coverage."),
      },
    );
  };

  return (
    <DetailPageSection
      title="Coverages"
      className="h-auto"
      action={
        canEdit ? (
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-[10px]"
            onClick={() => setDraft({ values: emptyPolicyCoverageForm(), coverage: null })}
          >
            <IconPlus className="size-4" aria-hidden="true" />
            Add coverage
          </Button>
        ) : undefined
      }
    >
      {rows.length > 0 ? (
        <PolicyCoveragesGrid
          rows={rows}
          onEdit={
            canEdit
              ? (id) => {
                  const coverage = find(id);
                  if (coverage) setDraft({ values: policyCoverageToForm(coverage), coverage });
                }
              : undefined
          }
          onRemove={canEdit ? (id) => setRemoving(find(id) ?? null) : undefined}
        />
      ) : (
        <p className="text-sm/5 text-label-secondary">No coverages on this policy.</p>
      )}

      <PolicyCoverageDialog
        initial={draft?.values ?? null}
        isNew={draft?.coverage === null}
        isPending={addCoverage.isPending || updateCoverage.isPending}
        onOpenChange={(open) => {
          if (!open) setDraft(null);
        }}
        onSubmit={onSave}
      />
      <CoverageConfirmDialog
        coverage={confirming}
        onOpenChange={(open) => {
          if (!open) setConfirming(null);
        }}
      />
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
        title={removing ? `Remove ${removing.label}?` : "Remove the coverage?"}
        description="It comes off this policy. No more unit notices are drafted for it."
        confirmLabel="Remove"
        pendingLabel="Removing…"
        isPending={removeCoverage.isPending}
        onConfirm={confirmRemove}
      />
    </DetailPageSection>
  );
}
