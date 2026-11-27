"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { getApiErrorMessage } from "@/shared/lib/errors";
import { httpStatusOf } from "@/shared/lib/monitoring";
import {
  EditDateField,
  EditEntityField,
  EditTextareaField,
  FormModal,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useAssetAssignmentMutations } from "../hooks/use-asset-assignment-mutations";
import { useAssetPeriods } from "../hooks/use-asset-periods";
import { ASSET_NOUN, type AssetKind, type AssetRef, assignmentMaxDate } from "../model/asset-kind";
import {
  driverTermsFromEmployment,
  driverTransferBody,
  transferBody,
  transferFormDefaults,
  transferFormSchema,
  type TransferFormValues,
} from "../model/assignment-forms";
import { AssignmentConflict } from "./assignment-conflict";
import { AssignmentDialogFooter } from "./assignment-dialog-footer";
import { DriverTermsFields } from "./driver-terms-fields";

const FORM_ID = "asset-transfer-form";

export interface TransferDialogProps {
  kind: AssetKind;
  /** An ASSIGNED asset — a pool one is assigned, not transferred. */
  asset: AssetRef | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Transfer — move a truck / trailer / driver from its company straight to
 * another in one transaction (`POST /{kind}s/{uuid}/transfer`, D13: one
 * effective date ends the old period and starts the new one). The
 * destination is any company the user can access except the current one —
 * when it is outside the page's selection the detail answers 404 afterwards
 * and the page shows the "moved" state with "Show in <company>". A driver's
 * new stint copies the current terms; the form starts from them and sends
 * only the ones changed. An active trip blocks it (409, kept in the dialog).
 */
export function TransferDialog({ kind, asset, open, onOpenChange }: TransferDialogProps) {
  const noun = ASSET_NOUN[kind];
  const { transfer } = useAssetAssignmentMutations(kind);
  const [conflict, setConflict] = useState<string | null>(null);
  const currentCompanyUuid = asset?.company?.uuid;
  // The driver's current stint seeds the terms; vehicles have none.
  const { currentEmployment } = useAssetPeriods(kind, asset?.uuid ?? "", open && kind === "driver");
  const defaults = useMemo(
    () => transferFormDefaults(driverTermsFromEmployment(currentEmployment)),
    [currentEmployment],
  );

  const form = useForm<TransferFormValues>({
    resolver: zodResolver(transferFormSchema) as unknown as Resolver<TransferFormValues>,
    defaultValues: defaults,
  });

  // Every opening starts from the defaults. The stint's terms may land (or
  // refetch — a realtime event, a window focus) after the dialog opened: they
  // become the new defaults, but a field the user already edited keeps its
  // value — the picked company, date and reason are never wiped.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (!open) {
      wasOpen.current = false;
      return;
    }
    if (!wasOpen.current) {
      wasOpen.current = true;
      form.reset(defaults);
      setConflict(null);
      return;
    }
    form.reset(defaults, { keepDirtyValues: true });
  }, [open, defaults, form]);

  const onSubmit = async (values: TransferFormValues) => {
    if (!asset) return;
    setConflict(null);
    const data =
      kind === "driver"
        ? driverTransferBody(values, form.formState.dirtyFields)
        : transferBody(values);
    try {
      const updated = await transfer.mutateAsync({ uuid: asset.uuid, data });
      const company = updated.company?.name;
      showSuccessToast(
        company ? `${asset.label} transferred to ${company}` : `${asset.label} transferred`,
      );
      onOpenChange(false);
    } catch (error) {
      if (httpStatusOf(error) === 409) {
        setConflict(getApiErrorMessage(error, `This ${noun} cannot be transferred right now.`));
        return;
      }
      showApiErrorToast(error, `Could not transfer the ${noun}.`);
    }
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!next && transfer.isPending) return;
        onOpenChange(next);
      }}
      title={asset ? `Transfer ${asset.label}` : `Transfer ${noun}`}
      footer={
        <AssignmentDialogFooter
          formId={FORM_ID}
          submitLabel="Transfer"
          isPending={transfer.isPending}
          onCancel={() => onOpenChange(false)}
        />
      }
    >
      <Form {...form}>
        <form id={FORM_ID} onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-1.5">
          <p className="pb-2 text-sm text-label-secondary">
            {asset?.company?.name
              ? `The ${noun} leaves ${asset.company.name} and joins the chosen company on the effective date.`
              : `The ${noun} moves to the chosen company on the effective date.`}
          </p>
          <AssignmentConflict message={conflict} />
          <EditEntityField
            control={form.control}
            name="to_company_uuid"
            label="To company"
            entityType="company"
            params={{ exclude: currentCompanyUuid ? [currentCompanyUuid] : undefined }}
            required
          />
          <EditDateField
            control={form.control}
            name="effective_on"
            label="Effective date (default today)"
            max={assignmentMaxDate(kind)}
          />
          <EditTextareaField control={form.control} name="end_reason" label="Reason (optional)" />
          {kind === "driver" ? <DriverTermsFields control={form.control} /> : null}
        </form>
      </Form>
    </FormModal>
  );
}
