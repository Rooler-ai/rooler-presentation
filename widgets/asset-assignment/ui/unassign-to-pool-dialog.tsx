"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm, type Control, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { useOffboardingReasonsQuery } from "@/features/hr-offboarding-templates";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { httpStatusOf } from "@/shared/lib/monitoring";
import {
  EditDateField,
  EditSelectField,
  EditTextareaField,
  FormModal,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useAssetAssignmentMutations } from "../hooks/use-asset-assignment-mutations";
import {
  ASSET_NOUN,
  UNASSIGN_CONSEQUENCE,
  type AssetKind,
  type AssetRef,
  assignmentMaxDate,
} from "../model/asset-kind";
import {
  driverUnassignBody,
  UNASSIGN_FORM_DEFAULTS,
  unassignBody,
  unassignFormSchema,
  type UnassignFormValues,
} from "../model/assignment-forms";
import { AssignmentConflict } from "./assignment-conflict";
import { AssignmentDialogFooter } from "./assignment-dialog-footer";

const FORM_ID = "asset-unassign-form";

export interface UnassignToPoolDialogProps {
  kind: AssetKind;
  asset: AssetRef | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Unassign — release a truck / trailer / driver from its company to the
 * organization's pool (`POST /{kind}s/{uuid}/unassign`). The body says what
 * the backend clears with it before the user confirms. The only blocker is an
 * active trip (409, D27): its sentence stays inside the dialog. A driver's
 * end reason may be one of the organization's offboarding reasons.
 */
export function UnassignToPoolDialog({
  kind,
  asset,
  open,
  onOpenChange,
}: UnassignToPoolDialogProps) {
  const noun = ASSET_NOUN[kind];
  const { unassign } = useAssetAssignmentMutations(kind);
  const [conflict, setConflict] = useState<string | null>(null);

  const form = useForm<UnassignFormValues>({
    resolver: zodResolver(unassignFormSchema) as unknown as Resolver<UnassignFormValues>,
    defaultValues: UNASSIGN_FORM_DEFAULTS,
  });

  useEffect(() => {
    if (!open) return;
    form.reset(UNASSIGN_FORM_DEFAULTS);
    setConflict(null);
  }, [open, form]);

  const companyName = asset?.company?.name;

  const onSubmit = async (values: UnassignFormValues) => {
    if (!asset) return;
    setConflict(null);
    const data = kind === "driver" ? driverUnassignBody(values) : unassignBody(values);
    try {
      await unassign.mutateAsync({ uuid: asset.uuid, data });
      showSuccessToast(`${asset.label} moved to the unassigned pool`);
      onOpenChange(false);
    } catch (error) {
      if (httpStatusOf(error) === 409) {
        setConflict(getApiErrorMessage(error, `This ${noun} cannot be unassigned right now.`));
        return;
      }
      showApiErrorToast(error, `Could not unassign the ${noun}.`);
    }
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!next && unassign.isPending) return;
        onOpenChange(next);
      }}
      title={asset ? `Unassign ${asset.label}` : `Unassign ${noun}`}
      footer={
        <AssignmentDialogFooter
          formId={FORM_ID}
          submitLabel="Unassign"
          isPending={unassign.isPending}
          destructive
          onCancel={() => onOpenChange(false)}
        />
      }
    >
      <Form {...form}>
        <form id={FORM_ID} onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-1.5">
          <p className="pb-2 text-sm text-label-secondary">
            {companyName
              ? `The ${noun} leaves ${companyName} for the unassigned pool. `
              : `The ${noun} goes to the unassigned pool. `}
            {UNASSIGN_CONSEQUENCE[kind]}
          </p>
          <AssignmentConflict message={conflict} />
          <EditDateField
            control={form.control}
            name="ended_on"
            label="End date (default today)"
            max={assignmentMaxDate(kind)}
          />
          {kind === "driver" && open ? <OffboardingReasonField control={form.control} /> : null}
          <EditTextareaField control={form.control} name="end_reason" label="Reason (optional)" />
        </form>
      </Form>
    </FormModal>
  );
}

/**
 * The organization's offboarding reasons for a driver's end reason. Its own
 * component so the catalog is fetched only when a DRIVER is unassigned —
 * a truck or trailer has no use for it.
 */
function OffboardingReasonField({ control }: { control: Control<UnassignFormValues> }) {
  const { data } = useOffboardingReasonsQuery();
  const options = useMemo(
    () =>
      (data ?? [])
        .filter((reason) => reason.is_active)
        .map((reason) => ({ value: reason.uuid, label: reason.name })),
    [data],
  );
  if (options.length === 0) return null;
  return (
    <EditSelectField
      control={control}
      name="end_reason_uuid"
      label="Offboarding reason"
      options={options}
    />
  );
}
