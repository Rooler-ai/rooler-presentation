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
import type { BillsBatchRead, BillsBatchUpdate } from "@/shared/api/generated/models";

import { useUpdateBillsBatchMutation } from "../hooks/use-bills-batch-mutations";
import { billsBatchEditFormSchema, type BillsBatchEditFormValues } from "../lib/form-schemas";
import { DateField } from "@/shared/ui";

export interface BillsBatchEditDialogProps {
  batch: BillsBatchRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function BillsBatchEditDialog({ batch, open, onOpenChange }: BillsBatchEditDialogProps) {
  const updateMutation = useUpdateBillsBatchMutation();

  const form = useForm<BillsBatchEditFormValues>({
    resolver: zodResolver(
      billsBatchEditFormSchema,
    ) as unknown as Resolver<BillsBatchEditFormValues>,
    defaultValues: {
      bill_date: batch.bill_date ?? "",
      period_start: batch.period_start ?? "",
      period_end: batch.period_end ?? "",
      notes: batch.notes ?? "",
    },
    mode: "onSubmit",
  });

  const onSubmit = async (values: BillsBatchEditFormValues) => {
    const data: BillsBatchUpdate = {
      bill_date: values.bill_date || null,
      period_start: values.period_start || null,
      period_end: values.period_end || null,
      notes: values.notes || null,
    };
    try {
      await updateMutation.mutateAsync({ batchUuid: batch.uuid, data });
      showSuccessToast("Batch updated.");
      onOpenChange(false);
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            Edit batch{" "}
            {batch.reference_number ? (
              <span className="text-muted-foreground">{batch.reference_number}</span>
            ) : (
              "(draft)"
            )}
          </DialogTitle>
          <DialogDescription>Only a draft batch&apos;s header can be edited.</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
            <FormField
              control={form.control}
              name="bill_date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Bill date</FormLabel>
                  <FormControl>
                    <DateField value={field.value} onChange={field.onChange} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="period_start"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Period start</FormLabel>
                    <FormControl>
                      <DateField value={field.value} onChange={field.onChange} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="period_end"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Period end</FormLabel>
                    <FormControl>
                      <DateField value={field.value} onChange={field.onChange} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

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
                disabled={updateMutation.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : null}
                Save
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
