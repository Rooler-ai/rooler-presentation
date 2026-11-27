"use client";

import { useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { getApiErrorMessage } from "@/shared/lib/errors";
import { httpStatusOf } from "@/shared/lib/monitoring";
import { useSelectedCompanyUuids, useSingleCompanyId } from "@/shared/tenancy";
import {
  EditDateField,
  EditEntityField,
  FormModal,
  showApiErrorToast,
  showErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useAssetAssignmentMutations } from "../hooks/use-asset-assignment-mutations";
import { ASSET_NOUN, type AssetKind, type AssetRef, assignmentMaxDate } from "../model/asset-kind";
import {
  assignBody,
  assignFormDefaults,
  assignFormSchema,
  driverAssignBody,
  type AssignFormValues,
} from "../model/assignment-forms";
import { AssignmentDialogFooter } from "./assignment-dialog-footer";
import { DriverTermsFields } from "./driver-terms-fields";

const FORM_ID = "asset-assign-form";

export interface AssignToCompanyDialogProps {
  kind: AssetKind;
  /** The pool asset; the dialog renders nothing useful without one. */
  asset: AssetRef | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Assign — take a POOL truck / trailer / driver into a company
 * (`POST /{kind}s/{uuid}/assign`). The company offers the page's selection
 * (all accessible companies under "all"), preset to the one company a
 * one-company page acts on, so the asset lands where the user is looking. A
 * driver's stint takes the six employment terms; only the changed ones go.
 * A 409 means the asset is already at a company — its sentence comes back
 * with the way out (Transfer).
 */
export function AssignToCompanyDialog({
  kind,
  asset,
  open,
  onOpenChange,
}: AssignToCompanyDialogProps) {
  const noun = ASSET_NOUN[kind];
  const { assign } = useAssetAssignmentMutations(kind);
  const selectedCompanyUuids = useSelectedCompanyUuids();
  const singleCompanyId = useSingleCompanyId();

  const form = useForm<AssignFormValues>({
    resolver: zodResolver(assignFormSchema) as unknown as Resolver<AssignFormValues>,
    defaultValues: assignFormDefaults(singleCompanyId),
  });

  // Every opening starts from the defaults again.
  useEffect(() => {
    if (open) form.reset(assignFormDefaults(singleCompanyId));
  }, [open, singleCompanyId, form]);

  const onSubmit = async (values: AssignFormValues) => {
    if (!asset) return;
    const data =
      kind === "driver" ? driverAssignBody(values, form.formState.dirtyFields) : assignBody(values);
    try {
      const updated = await assign.mutateAsync({ uuid: asset.uuid, data });
      const company = updated.company?.name;
      showSuccessToast(
        company ? `${asset.label} assigned to ${company}` : `${asset.label} assigned`,
      );
      onOpenChange(false);
    } catch (error) {
      if (httpStatusOf(error) === 409) {
        // Already at a company: the backend says which; the way out is ours.
        showErrorToast(
          `${getApiErrorMessage(error, `This ${noun} is already assigned.`)} Use Transfer instead.`,
        );
        return;
      }
      showApiErrorToast(error, `Could not assign the ${noun}.`);
    }
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!next && assign.isPending) return;
        onOpenChange(next);
      }}
      title={asset ? `Assign ${asset.label}` : `Assign ${noun}`}
      footer={
        <AssignmentDialogFooter
          formId={FORM_ID}
          submitLabel="Assign"
          isPending={assign.isPending}
          onCancel={() => onOpenChange(false)}
        />
      }
    >
      <Form {...form}>
        <form id={FORM_ID} onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-1.5">
          <p className="pb-2 text-sm text-label-secondary">
            {kind === "driver"
              ? "The driver leaves the unassigned pool and starts working for this company; their login gets access to it."
              : `The ${noun} leaves the unassigned pool and belongs to this company from the start date.`}
          </p>
          <EditEntityField
            control={form.control}
            name="company_uuid"
            label="Company"
            entityType="company"
            params={{ only: selectedCompanyUuids ?? undefined }}
            required
          />
          <EditDateField
            control={form.control}
            name="started_on"
            label="Start date (default today)"
            max={assignmentMaxDate(kind)}
          />
          {kind === "driver" ? <DriverTermsFields control={form.control} /> : null}
        </form>
      </Form>
    </FormModal>
  );
}
