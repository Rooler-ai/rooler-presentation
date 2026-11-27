"use client";

import type { FormEventHandler } from "react";
import type { UseFormReturn } from "react-hook-form";

import { Button } from "@/shared/ui/components/button";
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
import { Switch } from "@/shared/ui/components/switch";
import { Textarea } from "@/shared/ui/components/textarea";
import { Spinner } from "@/shared/ui/components/spinner";
import { sanitizeArPaidAmountInput } from "@/shared/schemas";
import { cn } from "@/shared/lib/cn";

import type { ArLoadFeeFormValues } from "../lib/ar-load-fee-form.schema";

export type ArLoadFeeFormProps = {
  form: UseFormReturn<ArLoadFeeFormValues>;
  isSaving: boolean;
  submitLabel: string;
  savingLabel: string;
  /** Drop outer border when rendered inside a dialog. */
  embedded?: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onCancel: () => void;
};

export function ArLoadFeeForm({
  form,
  isSaving,
  submitLabel,
  savingLabel,
  embedded = false,
  onSubmit,
  onCancel,
}: ArLoadFeeFormProps) {
  return (
    <Form {...form}>
      <form
        onSubmit={onSubmit}
        className={cn("space-y-3", !embedded && "rounded-md border border-border bg-muted/30 p-3")}
        noValidate
      >
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                Name <span className="text-destructive">*</span>
              </FormLabel>
              <FormControl>
                <Input
                  {...field}
                  disabled={isSaving}
                  placeholder="e.g. Detention"
                  className="text-sm"
                />
              </FormControl>
              <FormMessage />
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
                  disabled={isSaving}
                  placeholder="Optional details"
                  rows={2}
                  className="text-sm resize-none"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="amount"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                Amount <span className="text-destructive">*</span>
              </FormLabel>
              <FormControl>
                <Input
                  {...field}
                  inputMode="decimal"
                  disabled={isSaving}
                  placeholder="0.00"
                  className="text-sm"
                  onChange={(e) => field.onChange(sanitizeArPaidAmountInput(e.target.value))}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="include_on_invoice"
          render={({ field }) => (
            <FormItem className="flex flex-row items-center justify-between gap-3 rounded-md border border-border/60 bg-background px-3 py-2">
              <div className="space-y-0.5">
                <FormLabel className="text-sm font-medium">Include on invoice</FormLabel>
                <FormDescription className="text-xs">
                  When enabled, this fee appears on the customer invoice.
                </FormDescription>
              </div>
              <FormControl>
                <Switch
                  size="sm"
                  checked={Boolean(field.value)}
                  disabled={isSaving}
                  onCheckedChange={(checked) => field.onChange(Boolean(checked))}
                />
              </FormControl>
            </FormItem>
          )}
        />

        <div className="flex justify-end gap-2 pt-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8"
            disabled={isSaving}
            onClick={onCancel}
          >
            Cancel
          </Button>
          <Button type="submit" size="sm" className="h-8" disabled={isSaving}>
            {isSaving ? (
              <>
                <Spinner className="me-2 size-3.5" aria-hidden />
                {savingLabel}
              </>
            ) : (
              submitLabel
            )}
          </Button>
        </div>
      </form>
    </Form>
  );
}
