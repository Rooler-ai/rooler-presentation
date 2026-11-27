"use client";

import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Textarea } from "@/shared/ui/components/textarea";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { showErrorToast, showSuccessToast } from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";
import type { BalanceRead, BalanceUpdate } from "@/shared/api/generated/models";

import { useUpdateDriverBalanceMutation } from "../hooks/use-driver-balance-mutations";
import {
  driverBalanceUpdateFormSchema,
  type DriverBalanceUpdateFormValues,
} from "../lib/driver-balance-form.schema";

export interface DriverBalanceEditDialogProps {
  balance: BalanceRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DriverBalanceEditDialog({
  balance,
  open,
  onOpenChange,
}: DriverBalanceEditDialogProps) {
  const updateMutation = useUpdateDriverBalanceMutation();

  const form = useForm<DriverBalanceUpdateFormValues>({
    resolver: zodResolver(
      driverBalanceUpdateFormSchema,
    ) as unknown as Resolver<DriverBalanceUpdateFormValues>,
    defaultValues: {
      description: balance.description ?? "",
      notes: balance.notes ?? "",
      total_installments: balance.total_installments?.toString() ?? "",
      installment_amount: balance.installment_amount ?? "",
      // Positive on the wire now; the stored sign comes from `is_refundable`.
      target_amount: balance.target_amount ?? "",
    },
    mode: "onSubmit",
  });

  const isPending = updateMutation.isPending;

  const onSubmit = async (values: DriverBalanceUpdateFormValues) => {
    const data: BalanceUpdate = {
      description: values.description || null,
      notes: values.notes || null,
      total_installments: values.total_installments ? Number(values.total_installments) : null,
      installment_amount: values.installment_amount || null,
      target_amount: values.target_amount || null,
    };
    try {
      await updateMutation.mutateAsync({ balanceUuid: balance.uuid, data });
      showSuccessToast("Driver balance updated.");
      onOpenChange(false);
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit driver balance</DialogTitle>
          <DialogDescription>
            Update the balance metadata. The amount itself is computed from payroll.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="Optional description" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="total_installments"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Installments</FormLabel>
                    <FormControl>
                      <Input {...field} inputMode="numeric" placeholder="Optional" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="installment_amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Installment amount</FormLabel>
                    <FormControl>
                      <Input {...field} inputMode="decimal" placeholder="Optional" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="target_amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Target amount</FormLabel>
                  <FormControl>
                    <Input {...field} inputMode="decimal" placeholder="Optional" />
                  </FormControl>
                  <FormMessage />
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
                    <Textarea {...field} rows={2} placeholder="Optional notes…" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving…
                  </>
                ) : (
                  "Save changes"
                )}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
