"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Switch } from "@/shared/ui/components/switch";
import { Spinner } from "@/shared/ui/components/spinner";
import { Textarea } from "@/shared/ui/components/textarea";
import {
  CompanyField,
  EntitySelect,
  setCompanyChoiceError,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import {
  COMPANY_REQUIRED_MESSAGE,
  useResetOnCompanyChange,
  useSingleCompanyId,
  useTargetCompanyUuid,
  withCompanyUuid,
} from "@/shared/tenancy";
import { DriverCut } from "@/shared/api/generated/models";
import type { AccessorialPolicyRead } from "@/shared/api/generated/models";

import {
  accessorialPolicyFormSchema,
  accessorialPolicyFormValuesToCreate,
  accessorialPolicyFormValuesToUpdate,
  accessorialPolicyToFormValues,
  DRIVER_CUT_VALUES,
  type AccessorialPolicyFormValues,
} from "../lib/accessorial-policy-form.schema";
import { DRIVER_CUT_LABELS } from "../model/labels";
import {
  useCreateAccessorialPolicyMutation,
  useUpdateAccessorialPolicyMutation,
} from "../hooks/use-accessorial-policy-mutations";

export interface AccessorialPolicyFormDialogProps {
  /** Provide an existing policy to edit; omit for create mode. */
  policy?: AccessorialPolicyRead | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Create / edit an accessorial policy — the driver's cut of one accessorial
 * type (TONU / Detention / Layover / Lumper). `financial_type_uuid` is
 * create-only, same lock treatment as `financial-type-form-dialog.tsx`
 * locks `category` and `charge-tariff-form-dialog.tsx` locks its own type.
 */
export function AccessorialPolicyFormDialog({
  policy = null,
  open,
  onOpenChange,
}: AccessorialPolicyFormDialogProps) {
  const isEdit = Boolean(policy);
  const createMutation = useCreateAccessorialPolicyMutation();
  const updateMutation = useUpdateAccessorialPolicyMutation();
  const isSaving = createMutation.isPending || updateMutation.isPending;
  const singleCompanyId = useSingleCompanyId();

  const form = useForm<AccessorialPolicyFormValues>({
    resolver: zodResolver(accessorialPolicyFormSchema),
    values: accessorialPolicyToFormValues(policy),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });
  // The financial type must be the policy's company's own (or a global system
  // one): the picker lists what that company sees.
  const typeCompanyUuid = useTargetCompanyUuid(form.watch("company_uuid") || null);
  useResetOnCompanyChange(form, ["financial_type_uuid"], "");

  const driverCut = form.watch("driver_cut");

  // The dialog stays mounted while closed and its `key` doesn't change
  // between two consecutive creates (both are `"create"`), so `values`
  // above never resees on its own — without this, a half-typed then
  // cancelled draft reappears the next time the dialog opens.
  useEffect(() => {
    if (open) form.reset(accessorialPolicyToFormValues(policy));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      if (policy) {
        await updateMutation.mutateAsync({
          policyUuid: policy.uuid,
          data: accessorialPolicyFormValuesToUpdate(values),
        });
        showSuccessToast("Accessorial policy updated.");
      } else {
        if (!values.company_uuid) {
          form.setError("company_uuid", { type: "required", message: COMPANY_REQUIRED_MESSAGE });
          return;
        }
        await createMutation.mutateAsync(
          withCompanyUuid(
            accessorialPolicyFormValuesToCreate(values),
            values.company_uuid,
            singleCompanyId,
          ),
        );
        showSuccessToast("Accessorial policy created.");
      }
      onOpenChange(false);
    } catch (error: unknown) {
      if (!setCompanyChoiceError(error, form.setError)) showApiErrorToast(error);
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit accessorial policy" : "New accessorial policy"}</DialogTitle>
          <DialogDescription>
            How much of this accessorial reaches the driver. It never sets the amount — a dispatcher
            enters that from the broker&apos;s confirmation.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
            {isEdit ? null : <CompanyField disabled={isSaving} />}
            <FormField
              control={form.control}
              name="financial_type_uuid"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Accessorial type</FormLabel>
                  <FormControl>
                    <EntitySelect
                      entityType="financial_type"
                      params={{ category: "accessory", companyUuid: typeCompanyUuid }}
                      value={field.value || null}
                      onChange={(uuid) => field.onChange(uuid ?? "")}
                      disabled={isSaving || isEdit}
                      placeholder="Select type"
                    />
                  </FormControl>
                  {isEdit ? (
                    <FormDescription>
                      The accessorial type is fixed once the policy exists.
                    </FormDescription>
                  ) : null}
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="driver_cut"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Driver gets</FormLabel>
                  <FormControl>
                    <Select value={field.value} onValueChange={field.onChange} disabled={isSaving}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {DRIVER_CUT_VALUES.map((value) => (
                          <SelectItem key={value} value={value}>
                            {DRIVER_CUT_LABELS[value]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {driverCut === DriverCut.fixed_amount ? (
              <FormField
                control={form.control}
                name="cut_value"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Fixed amount</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        inputMode="decimal"
                        placeholder="0.00"
                        disabled={isSaving}
                      />
                    </FormControl>
                    <FormDescription>
                      Paid every time, regardless of what the accessorial was worth.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : null}

            <FormField
              control={form.control}
              name="adds_to_rate"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border border-line p-3">
                  <div className="flex flex-col gap-0.5">
                    <FormLabel className="text-sm font-medium">Bills to the broker</FormLabel>
                    <FormDescription>
                      Default for whether this is billed on top of the rate.
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      disabled={isSaving}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notes</FormLabel>
                  <FormControl>
                    <Textarea {...field} rows={2} placeholder="Optional" disabled={isSaving} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? (
                  <>
                    <Spinner className="me-2 size-4" aria-hidden />
                    Saving…
                  </>
                ) : isEdit ? (
                  "Save changes"
                ) : (
                  "Create policy"
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
