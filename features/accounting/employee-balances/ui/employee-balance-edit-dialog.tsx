"use client";

import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";

import type { EmployeeBalanceRead } from "@/shared/api/generated/models";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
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

import { useUpdateEmployeeBalanceMutation } from "../hooks/use-employee-balance-mutations";
import {
  employeeBalanceFormValuesToUpdate,
  employeeBalanceUpdateFormSchema,
  type EmployeeBalanceUpdateFormValues,
} from "../lib/employee-balance-form.schema";

export interface EmployeeBalanceEditDialogProps {
  balance: EmployeeBalanceRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EmployeeBalanceEditDialog({
  balance,
  open,
  onOpenChange,
}: EmployeeBalanceEditDialogProps) {
  const updateMutation = useUpdateEmployeeBalanceMutation();

  const schema = useMemo(
    () => employeeBalanceUpdateFormSchema(balance.opening_balance),
    [balance.opening_balance],
  );
  const form = useForm<EmployeeBalanceUpdateFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      description: balance.description ?? "",
      installment_amount: balance.installment_amount ?? "",
      notes: balance.notes ?? "",
    },
    mode: "onSubmit",
  });

  const isPending = updateMutation.isPending;

  const onSubmit = async (values: EmployeeBalanceUpdateFormValues) => {
    try {
      await updateMutation.mutateAsync({
        balanceUuid: balance.uuid,
        data: employeeBalanceFormValuesToUpdate(values),
      });
      showSuccessToast("Employee balance updated.");
      onOpenChange(false);
    } catch (error) {
      showApiErrorToast(error, "Could not update the balance.");
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && isPending) return;
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit employee balance</DialogTitle>
          <DialogDescription>
            Update the description, the notes and the installment. A new installment amount applies
            from the next installment raised; the amount itself is fixed.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="What the balance is for" disabled={isPending} />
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
                    <Input {...field} inputMode="decimal" placeholder="0.00" disabled={isPending} />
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
                    <Textarea
                      {...field}
                      rows={2}
                      placeholder="Optional notes…"
                      disabled={isPending}
                    />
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
