"use client";

import { logger } from "@/shared/lib";

import { useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";

import type {
  InspectionViolationCreate,
  InspectionViolationRead,
  InspectionViolationUpdate,
} from "@/shared/api/generated/models";
import { createViolationFormSchema, type CreateViolationFormValues } from "@/shared/schemas";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import { Textarea } from "@/shared/ui/components/textarea";

import { useCreateViolationMutation, useUpdateViolationMutation } from "../../hooks";

export type ViolationFormMode = "create" | "edit";

const DEFAULT_VALUES: CreateViolationFormValues = {
  code: "",
  description: "",
  unit: "",
  out_of_service: false,
  severity_weight: "",
  fine_amount: "",
};

function violationToFormValues(v: InspectionViolationRead): CreateViolationFormValues {
  return {
    code: v.code,
    description: v.description ?? "",
    unit: v.unit ?? "",
    out_of_service: v.out_of_service,
    severity_weight: v.severity_weight != null ? String(v.severity_weight) : "",
    fine_amount: v.fine_amount ?? "",
  };
}

const orNull = (s: string | undefined) => (s?.trim() ? s.trim() : null);
const numberOrUndefined = (s: string | undefined) => (s?.trim() ? Number(s) : undefined);

function toCreatePayload(v: CreateViolationFormValues): InspectionViolationCreate {
  return {
    code: v.code.trim(),
    description: orNull(v.description),
    unit: orNull(v.unit),
    out_of_service: v.out_of_service,
    severity_weight: numberOrUndefined(v.severity_weight),
    ...(v.fine_amount?.trim() && { fine_amount: v.fine_amount.trim() }),
  };
}

function toUpdatePayload(v: CreateViolationFormValues): InspectionViolationUpdate {
  return {
    code: v.code.trim(),
    description: orNull(v.description),
    unit: orNull(v.unit),
    out_of_service: v.out_of_service,
    severity_weight: numberOrUndefined(v.severity_weight) ?? null,
    fine_amount: v.fine_amount?.trim() ? v.fine_amount.trim() : null,
  };
}

interface ViolationFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: ViolationFormMode;
  inspectionUuid: string;
  /** The violation being edited — required in "edit" mode. */
  violation?: InspectionViolationRead | null;
}

/** Shared create/edit dialog for inspection violations — one form, one Dialog. */
export function ViolationFormDialog({
  open,
  onOpenChange,
  mode,
  inspectionUuid,
  violation = null,
}: ViolationFormDialogProps) {
  const isEdit = mode === "edit";
  const createViolation = useCreateViolationMutation(inspectionUuid);
  const updateViolation = useUpdateViolationMutation(inspectionUuid);

  const form = useForm<CreateViolationFormValues>({
    resolver: zodResolver(
      createViolationFormSchema,
    ) as unknown as Resolver<CreateViolationFormValues>,
    defaultValues: DEFAULT_VALUES,
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  useEffect(() => {
    if (!open) return;
    form.reset(isEdit && violation ? violationToFormValues(violation) : DEFAULT_VALUES);
  }, [open, isEdit, violation, form]);

  const handleOpenChange = (value: boolean) => {
    if (!value) form.reset(DEFAULT_VALUES);
    onOpenChange(value);
  };

  const handleSubmit = async (values: CreateViolationFormValues) => {
    try {
      if (isEdit && violation) {
        await updateViolation.mutateAsync({ uuid: violation.uuid, body: toUpdatePayload(values) });
        showSuccessToast("Violation updated.");
      } else {
        await createViolation.mutateAsync(toCreatePayload(values));
        showSuccessToast("Violation created.");
      }
      handleOpenChange(false);
    } catch (error) {
      logger.captureException(error, { source: isEdit ? "violation/update" : "violation/create" });
      showApiErrorToast(error, `Couldn't ${isEdit ? "update" : "create"} the violation.`);
    }
  };

  const title = isEdit ? "Edit Violation" : "Create Violation";
  const submitLabel = isEdit ? "Save Changes" : "Create Violation";
  const isSubmitting =
    form.formState.isSubmitting || createViolation.isPending || updateViolation.isPending;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="flex max-h-[85vh] flex-col gap-0 rounded-3xl p-0 sm:max-w-[440px]"
      >
        <div className="flex h-[54px] shrink-0 items-center justify-between border-b border-line px-4 py-3">
          <DialogTitle className="text-xl leading-8 font-medium text-label">{title}</DialogTitle>
          <DialogClose className="text-base leading-5 font-medium text-status-red outline-none">
            Close
          </DialogClose>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="flex min-h-0 flex-1 flex-col">
            <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto p-4">
              <FormField
                control={form.control}
                name="code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Code cited <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="393.75A" className="h-8 text-sm" autoFocus />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="unit"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Unit</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        value={field.value ?? ""}
                        placeholder="Truck"
                        className="h-8 text-sm"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-3">
                <FormField
                  control={form.control}
                  name="severity_weight"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Severity Weight</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          value={field.value ?? ""}
                          type="number"
                          placeholder="—"
                          className="h-8 text-sm"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="fine_amount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Fine Amount</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          value={field.value ?? ""}
                          type="number"
                          placeholder="0.00"
                          className="h-8 text-sm"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="out_of_service"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center gap-2 space-y-0">
                    <FormControl>
                      <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                    <FormLabel className="font-normal">
                      Placed unit or driver out of service
                    </FormLabel>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        value={field.value ?? ""}
                        placeholder="Description…"
                        rows={3}
                        className="text-sm"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="flex shrink-0 justify-end gap-2 border-t border-line p-4">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isSubmitting}
                onClick={() => handleOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> Saving…
                  </>
                ) : (
                  submitLabel
                )}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
