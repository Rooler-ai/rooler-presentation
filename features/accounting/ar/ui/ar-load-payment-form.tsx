"use client";

import type { FormEventHandler } from "react";
import type { UseFormReturn } from "react-hook-form";
import { Magnet } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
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
import { Spinner } from "@/shared/ui/components/spinner";
import { sanitizeArPaidAmountInput } from "@/shared/schemas";
import { cn } from "@/shared/lib/cn";

import type { ArLoadPaymentFormValues } from "../lib/ar-load-payment-form.schema";

export type ArLoadPaymentFormProps = {
  form: UseFormReturn<ArLoadPaymentFormValues>;
  isSaving: boolean;
  submitLabel: string;
  savingLabel: string;
  fillAmount?: string | null;
  /** Drop outer border when rendered inside a dialog. */
  embedded?: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onCancel: () => void;
};

export function ArLoadPaymentForm({
  form,
  isSaving,
  submitLabel,
  savingLabel,
  fillAmount = null,
  embedded = false,
  onSubmit,
  onCancel,
}: ArLoadPaymentFormProps) {
  return (
    <Form {...form}>
      <form
        onSubmit={onSubmit}
        className={cn("space-y-3", !embedded && "rounded-md border border-border bg-muted/30 p-3")}
        noValidate
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="paymentDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Payment date <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  <Input
                    type="date"
                    disabled={isSaving}
                    className="h-9 w-full min-w-0 text-sm"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="referenceNumber"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Reference number</FormLabel>
                <FormControl>
                  <Input
                    placeholder="Optional"
                    disabled={isSaving}
                    className="h-9 w-full min-w-0 text-sm"
                    {...field}
                    value={field.value ?? ""}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="amount"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                Amount <span className="text-destructive">*</span>
              </FormLabel>
              <FormControl>
                <div className="flex w-full max-w-xs items-center gap-1">
                  <div className="relative min-w-0 flex-1">
                    <span
                      aria-hidden
                      className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm tabular-nums text-muted-foreground"
                    >
                      $
                    </span>
                    <Input
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="0.00"
                      disabled={isSaving}
                      className="h-9 w-full min-w-0 pl-7 pr-2 text-sm tabular-nums"
                      name={field.name}
                      ref={field.ref}
                      onBlur={field.onBlur}
                      value={field.value ?? ""}
                      onChange={(event) =>
                        field.onChange(sanitizeArPaidAmountInput(event.currentTarget.value))
                      }
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={isSaving || !fillAmount}
                    className="h-9 w-9 shrink-0 cursor-pointer rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                    aria-label="Fill paid amount with remaining balance"
                    title="Fill with remaining balance"
                    onClick={() => {
                      if (!fillAmount) return;
                      form.setValue("amount", fillAmount, {
                        shouldValidate: true,
                        shouldDirty: true,
                        shouldTouch: true,
                      });
                    }}
                  >
                    <Magnet size={20} strokeWidth={1.5} aria-hidden />
                  </Button>
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="note"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Note</FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  disabled={isSaving}
                  placeholder="Optional"
                  rows={2}
                  className="resize-none text-sm"
                  value={field.value ?? ""}
                />
              </FormControl>
              <FormMessage />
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
