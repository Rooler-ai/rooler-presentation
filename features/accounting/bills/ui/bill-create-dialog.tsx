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
import type { BillCreate } from "@/shared/api/generated/models";
import { VendorSelector } from "@/entities/vendor";

import { useCreateBillMutation } from "../hooks/use-bill-mutations";
import { billCreateFormSchema, type BillCreateFormValues } from "../lib/form-schemas";
import { BILL_TYPE_OPTIONS } from "../model/bill";
import { DateField } from "@/shared/ui";

export interface BillCreateDialogProps {
  batchUuid: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (billUuid: string) => void;
}

const defaultValues: BillCreateFormValues = {
  vendor_uuid: "",
  bill_type: "",
  bill_date: "",
  period_start: "",
  period_end: "",
  description: "",
  notes: "",
};

export function BillCreateDialog({
  batchUuid,
  open,
  onOpenChange,
  onCreated,
}: BillCreateDialogProps) {
  const createMutation = useCreateBillMutation();

  const form = useForm<BillCreateFormValues>({
    resolver: zodResolver(billCreateFormSchema) as unknown as Resolver<BillCreateFormValues>,
    defaultValues,
    mode: "onSubmit",
  });

  const isPending = createMutation.isPending;

  const onSubmit = async (values: BillCreateFormValues) => {
    const payload: BillCreate = {
      vendor_uuid: values.vendor_uuid,
      bill_type: values.bill_type,
      bill_date: values.bill_date,
      period_start: values.period_start || null,
      period_end: values.period_end || null,
    };
    if (values.description) payload.description = values.description;
    if (values.notes) payload.notes = values.notes;

    try {
      const bill = await createMutation.mutateAsync({ batchUuid, data: payload });
      showSuccessToast("Bill created.");
      form.reset(defaultValues);
      onOpenChange(false);
      onCreated?.(bill.uuid);
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New bill</DialogTitle>
          <DialogDescription>
            For a vendor this batch&apos;s generation can&apos;t reach — a shop, a factoring
            company, or an owner-operator it missed.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
            <FormField
              control={form.control}
              name="vendor_uuid"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Vendor <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <VendorSelector
                      value={field.value || null}
                      onChange={(v) => field.onChange(v ?? "")}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="bill_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Type <span className="text-destructive">*</span>
                  </FormLabel>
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
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Creating…
                  </>
                ) : (
                  "Create bill"
                )}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
