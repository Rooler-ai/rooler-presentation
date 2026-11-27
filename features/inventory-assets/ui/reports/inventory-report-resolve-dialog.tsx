"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import type { InventoryAssetRead, InventoryAssetReportRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { httpStatusOf } from "@/shared/lib";
import { showApiErrorToast, showInfoToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";
import { EditTextareaField } from "@/shared/ui/edit-fields";
import { FormModal, FormModalFooter } from "@/shared/ui/form-modal";
import { IconCheck } from "@/shared/ui/icons";

import { useInventoryAssetQuery } from "../../hooks/use-inventory-asset-queries";
import { useResolveInventoryAssetReportMutation } from "../../hooks/use-inventory-asset-reports";
import {
  buildResolveBody,
  reportFollowUpSteps,
  reportKindLabel,
  type ReportFollowUpAction,
  type ReportFollowUpStep,
} from "../../model/reports";
import { assetRequiresSignature } from "../../model/signature";
import { InventoryReturnDialog } from "../dialogs/inventory-return-dialog";
import { InventorySignaturePrompt } from "../dialogs/inventory-signature-prompt";
import { InventoryStatusDialog } from "../dialogs/inventory-status-dialog";

const schema = z.object({
  resolutionNote: z
    .string()
    .trim()
    .min(1, "Say what was done")
    .max(1000, "Keep it under 1000 characters"),
});
type Values = z.infer<typeof schema>;

export interface InventoryReportResolveDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  report: InventoryAssetReportRead | null;
}

const StepMarker = ({ index, done }: { index: number; done: boolean }) => (
  <span
    className={cn(
      "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums",
      done ? "border-transparent bg-accent-green/10 text-accent-green" : "border-line text-label",
    )}
    aria-hidden
  >
    {done ? <IconCheck className="size-3.5" /> : index}
  </span>
);

const StepRow = ({
  index,
  step,
  onRun,
}: {
  index: number;
  step: ReportFollowUpStep;
  onRun: (action: ReportFollowUpAction) => void;
}) => (
  <li className="flex items-center gap-3">
    <StepMarker index={index} done={step.state === "done"} />
    <span className="flex min-w-0 flex-1 flex-col">
      <span
        className={cn(
          "text-sm/5 font-medium",
          step.state === "done" ? "text-label-secondary" : "text-label",
        )}
      >
        {step.label}
      </span>
      {step.reason || step.state === "done" ? (
        <span className="text-xs/4 text-label-tertiary">
          {step.state === "done" ? `Done — ${step.reason ?? ""}` : step.reason}
        </span>
      ) : null}
    </span>
    {step.state === "available" ? (
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="shrink-0 rounded-lg"
        onClick={() => onRun(step.action)}
      >
        {step.label}
      </Button>
    ) : null}
  </li>
);

/**
 * Resolve a driver's report (`POST …/reports/{uuid}/resolve`). Resolving
 * changes nothing on the asset, so the dialog lists the asset's own actions
 * the report calls for — Return as lost; Return as damaged, then In repair —
 * read off the asset as it is now (done / to run / not possible), each one
 * the slice's existing Return or Status dialog opened preset. Resolve with a
 * note is the last step; the office may resolve without running them (the
 * report may be wrong). A 409 = resolved by someone else: the list refreshes.
 */
export function InventoryReportResolveDialog({
  open,
  onOpenChange,
  report,
}: InventoryReportResolveDialogProps) {
  const formId = useId();
  const mutation = useResolveInventoryAssetReportMutation();
  const assetQuery = useInventoryAssetQuery(open ? report?.asset.uuid : null);
  const asset = assetQuery.data ?? null;

  const [stepAction, setStepAction] = useState<ReportFollowUpAction | null>(null);
  const [signatureAsset, setSignatureAsset] = useState<InventoryAssetRead | null>(null);
  const [signatureOpen, setSignatureOpen] = useState(false);

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { resolutionNote: "" },
  });
  const reportUuid = report?.uuid ?? null;
  useEffect(() => {
    if (open) form.reset({ resolutionNote: "" });
  }, [open, reportUuid, form]);

  const steps = useMemo(
    () => (report ? reportFollowUpSteps(report.kind, asset) : []),
    [report, asset],
  );
  const returnDefaults = useMemo(
    () =>
      stepAction === "return_lost"
        ? { outcome: "lost" as const, note: report?.note ?? "" }
        : { outcome: "returned" as const, condition: "damaged", note: report?.note ?? "" },
    [stepAction, report?.note],
  );

  const submit = (values: Values) => {
    if (!report) return;
    mutation.mutate(
      { uuid: report.uuid, body: buildResolveBody(values.resolutionNote) },
      {
        onSuccess: () => {
          showSuccessToast(`Report on ${report.asset.name} resolved`);
          onOpenChange(false);
        },
        onError: (error) => {
          if (httpStatusOf(error) === 409) {
            showInfoToast("This report was already resolved.");
            onOpenChange(false);
            return;
          }
          showApiErrorToast(error, "Couldn't resolve the report.");
        },
      },
    );
  };

  const kindLabel = report ? reportKindLabel(report.kind).toLowerCase() : "";

  return (
    <>
      <FormModal
        open={open}
        onOpenChange={(next) => {
          if (!mutation.isPending) onOpenChange(next);
        }}
        title={`Resolve report on ${report?.asset.name ?? "the asset"}`}
        keepOnOutsidePress
        footer={
          <FormModalFooter
            formId={formId}
            onCancel={() => onOpenChange(false)}
            submitLabel="Resolve"
            isPending={mutation.isPending}
          />
        }
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm/5 text-label-secondary">
            {report?.driver?.name ?? "The driver"} reported it {kindLabel}
            {report?.note ? `: “${report.note}”` : "."}
          </p>

          <section className="flex flex-col gap-2">
            <h3 className="text-sm/5 font-semibold text-label">Before you resolve</h3>
            <p className="text-xs/4 text-label-tertiary">
              Resolving changes nothing on the asset. Record what happened first, then resolve with
              a note — the last step.
            </p>
            {assetQuery.isLoading ? (
              <span className="inline-flex items-center gap-2 text-sm/5 text-label-secondary">
                <Spinner className="size-4" /> Checking the asset…
              </span>
            ) : (
              <>
                {assetQuery.isError ? (
                  <p className="text-xs/4 text-label-tertiary">
                    Couldn’t read the asset — open its page to record what happened.
                  </p>
                ) : null}
                <ol className="flex flex-col gap-3">
                  {steps.map((step, index) => (
                    <StepRow
                      key={step.action}
                      index={index + 1}
                      step={step}
                      onRun={setStepAction}
                    />
                  ))}
                  <li className="flex items-center gap-3">
                    <StepMarker index={steps.length + 1} done={false} />
                    <span className="text-sm/5 font-medium text-label">Resolve with a note</span>
                  </li>
                </ol>
              </>
            )}
          </section>

          <Form {...form}>
            <form
              id={formId}
              onSubmit={(event) => {
                event.stopPropagation();
                void form.handleSubmit(submit)(event);
              }}
              noValidate
            >
              <EditTextareaField
                control={form.control}
                name="resolutionNote"
                label="Resolution note"
                placeholder="e.g. Taken back as lost, or Sent to repair"
              />
            </form>
          </Form>
        </div>
      </FormModal>

      <InventoryReturnDialog
        open={stepAction === "return_lost" || stepAction === "return_damaged"}
        onOpenChange={(next) => {
          if (!next) setStepAction(null);
        }}
        asset={asset}
        defaults={returnDefaults}
        onReturned={(returned) => {
          if (!assetRequiresSignature(returned)) return;
          setSignatureAsset(returned);
          setSignatureOpen(true);
        }}
      />
      <InventoryStatusDialog
        open={stepAction === "set_in_repair"}
        onOpenChange={(next) => {
          if (!next) setStepAction(null);
        }}
        asset={asset}
        defaultStatus="in_repair"
      />
      <InventorySignaturePrompt
        open={signatureOpen}
        onOpenChange={setSignatureOpen}
        asset={signatureAsset}
        kind="return"
        driverName={report?.driver?.name ?? asset?.responsible_driver?.name ?? null}
      />
    </>
  );
}
