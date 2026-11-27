"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { useOffboardingReasonsQuery } from "@/entities/offboarding-reason";
import { ApiError, getErrorMessage, normalizeError } from "@/shared/lib/errors";
import { showApiErrorToast, showSuccessToast, showWarningToast } from "@/shared/ui";
import { Alert, AlertDescription } from "@/shared/ui/components/alert";
import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";

import {
  useCompleteProcessMutation,
  useUpdateProcessMutation,
} from "../hooks/use-process-mutations";
import {
  clearsLastWorkingDay,
  completeBody,
  processToDetailValues,
  separationDetailsSchema,
  separationPatch,
  stillWorking,
  type SeparationDetailValues,
} from "../model/separation";
import type { OffboardingProcessRead } from "../model/types";
import { SeparationDetailsFields } from "./separation-details-fields";

export type SeparationFormMode = "edit" | "complete";

export interface SeparationFormDialogProps {
  open: boolean;
  mode: SeparationFormMode;
  process: OffboardingProcessRead;
  onClose: () => void;
}

const COPY: Record<SeparationFormMode, { title: string; description: string; submit: string }> = {
  edit: {
    title: "Edit separation details",
    description: "These can change at any time, also after the offboarding is completed.",
    submit: "Save",
  },
  complete: {
    title: "Complete offboarding",
    description: "Fill in what you know. Anything left out becomes a task to finish later.",
    submit: "Complete",
  },
};

/** The details edit (PATCH) and Complete (its optional body): one form, prefilled from the process. */
export function SeparationFormDialog({ open, mode, process, onClose }: SeparationFormDialogProps) {
  const copy = COPY[mode];
  const reasonsQuery = useOffboardingReasonsQuery(open);
  const update = useUpdateProcessMutation();
  const complete = useCompleteProcessMutation();
  const [refusal, setRefusal] = useState<string | null>(null);

  const baseline = useMemo(() => processToDetailValues(process), [process]);
  const canMoveDate = stillWorking(process);

  const form = useForm<SeparationDetailValues>({
    resolver: zodResolver(separationDetailsSchema) as unknown as Resolver<SeparationDetailValues>,
    defaultValues: baseline,
  });

  useEffect(() => {
    if (open) {
      form.reset(baseline);
      setRefusal(null);
    }
  }, [open, baseline, form]);

  const isPending = update.isPending || complete.isPending;

  const handleComplete = async (values: SeparationDetailValues) => {
    setRefusal(null);
    try {
      await complete.mutateAsync({ uuid: process.uuid, data: completeBody(values, baseline) });
      showSuccessToast("Offboarding completed");
      onClose();
    } catch (error) {
      // 409 "works until …": the backend's sentence belongs in the dialog, where
      // the person is deciding, not in a toast that fades.
      const normalized = normalizeError(error);
      if (normalized instanceof ApiError && normalized.statusCode === 409) {
        setRefusal(getErrorMessage(error));
      } else {
        showApiErrorToast(error, "Could not complete the offboarding.");
      }
    }
  };

  const handleEdit = async (values: SeparationDetailValues) => {
    if (clearsLastWorkingDay(values, baseline, canMoveDate)) {
      form.setError("effective_on", {
        message: "The last working day can't be removed. Pick a date.",
      });
      return;
    }
    const data = separationPatch(values, baseline, canMoveDate);
    if (Object.keys(data).length === 0) {
      onClose();
      return;
    }
    try {
      const saved = await update.mutateAsync({ uuid: process.uuid, data });
      showSuccessToast("Separation details saved");
      for (const warning of saved.warnings ?? []) showWarningToast(warning);
      onClose();
    } catch (error) {
      showApiErrorToast(error, "Could not save the separation details.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => (!o ? onClose() : undefined)}>
      <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{copy.title}</DialogTitle>
          <DialogDescription>{copy.description}</DialogDescription>
        </DialogHeader>

        {refusal ? (
          <Alert variant="destructive">
            <AlertDescription>{refusal}</AlertDescription>
          </Alert>
        ) : null}

        <Form {...form}>
          <form
            id="separation-form"
            onSubmit={form.handleSubmit(mode === "complete" ? handleComplete : handleEdit)}
          >
            <SeparationDetailsFields
              form={form}
              reasons={reasonsQuery.data ?? []}
              reasonsLoading={reasonsQuery.isLoading}
              effectiveOn={
                mode === "edit"
                  ? {
                      disabled: !canMoveDate,
                      hint: canMoveDate
                        ? "The driver keeps working until the end of this day."
                        : "The contract already ended, so this can't move now.",
                    }
                  : undefined
              }
            />
          </form>
        </Form>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button type="submit" form="separation-form" disabled={isPending}>
            {isPending ? <Spinner className="mr-2" /> : null}
            {copy.submit}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
