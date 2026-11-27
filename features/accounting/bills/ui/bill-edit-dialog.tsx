"use client";

import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/shared/ui/components/dialog";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Textarea } from "@/shared/ui/components/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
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
import type { BillRead, BillUpdate } from "@/shared/api/generated/models";

import { useUpdateBillMutation } from "../hooks/use-bill-mutations";
import { billEditFormSchema, type BillEditFormValues } from "../lib/form-schemas";
import { BILL_TYPE_OPTIONS } from "../model/bill";
import { DateField } from "@/shared/ui";

export interface BillEditDialogProps {
  bill: BillRead;
  batchUuid: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function BillEditDialog({ bill, batchUuid, open, onOpenChange }: BillEditDialogProps) {
  const updateMutation = useUpdateBillMutation();

  const form = useForm<BillEditFormValues>({
    resolver: zodResolver(billEditFormSchema) as unknown as Resolver<BillEditFormValues>,
    defaultValues: {
      bill_type: bill.bill_type ?? "",
      bill_date: bill.bill_date ?? "",
      period_start: bill.period_start ?? "",
      period_end: bill.period_end ?? "",
      description: bill.description ?? "",
      notes: bill.notes ?? "",
    },
    mode: "onSubmit",
  });

  const onSubmit = async (values: BillEditFormValues) => {
    const data: BillUpdate = {
      bill_type: values.bill_type || null,
      bill_date: values.bill_date,
      period_start: values.period_start || null,
      period_end: values.period_end || null,
      description: values.description || null,
      notes: values.notes || null,
    };
    try {
      await updateMutation.mutateAsync({ billUuid: bill.uuid, batchUuid, data });
      showSuccessToast("Bill updated.");
      onOpenChange(false);
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit bill {bill.reference_number ?? "(draft)"}</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
            <FormField
              control={form.control}
              name="bill_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Type</FormLabel>
                  <Select value={field.value || ""} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select bill type" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {BILL_TYPE_OPTIONS.map((o) => (
                        <SelectItem key={o.value} value={o.value}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="bill_date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Bill date <span className="text-destructive">*</span>
                  </FormLabel>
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
