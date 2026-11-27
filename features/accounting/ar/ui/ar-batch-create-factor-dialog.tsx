"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { z } from "zod";

import { Button } from "@/shared/ui/components/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { FormModal, ScopedLink } from "@/shared/ui";

const FORM_ID = "ar-batch-create-factor-form";

const factorPickSchema = z.object({
  company_factor_uuid: z.string().min(1, "Choose a factor"),
});

type FactorPickValues = z.infer<typeof factorPickSchema>;

export interface ArBatchCreateFactorOption {
  uuid: string;
  label: string;
}

export interface ArBatchCreateFactorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * The organization's factors, passed in by the host: `features/accounting/ar`
   * does not import `features/factoring-company-factors` (FSD sibling rule).
   */
  factorOptions: readonly ArBatchCreateFactorOption[];
  isLoadingFactors?: boolean;
  /**
   * The company the batch is for — pins the "Set up factoring" link to that
   * company's settings page (a per-company page). `null` under several / all:
   * the link then inherits the selection and the settings guard asks.
   */
  targetCompanyUuid: string | null;
  /** The backend's refusal, shown verbatim above the picker. */
  description?: string | null;
  isSubmitting: boolean;
  onSubmit: (companyFactorUuid: string) => void;
}

/**
 * The factor pick an AR batch needs when its company has no default factor. A
 * batch ALWAYS bills through a factor (direct billing is the invoice path
 * outside batches), so the create's 422 is final and this dialog is its only
 * remedy: the chosen uuid goes into `company_factor_uuid` on the retried POST.
 * Never offers "no factor" — `null` is refused by the backend too.
 */
export function ArBatchCreateFactorDialog({
  open,
  onOpenChange,
  factorOptions,
  isLoadingFactors = false,
  targetCompanyUuid,
  description,
  isSubmitting,
  onSubmit,
}: ArBatchCreateFactorDialogProps) {
  const form = useForm<FactorPickValues>({
    resolver: zodResolver(factorPickSchema),
    defaultValues: { company_factor_uuid: "" },
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  useEffect(() => {
    if (open) form.reset({ company_factor_uuid: "" });
  }, [open, form]);

  const noFactors = !isLoadingFactors && factorOptions.length === 0;

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title="Choose a factor"
      keepOnOutsidePress
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-[10px]"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            className="h-9 rounded-[10px]"
            disabled={isSubmitting || noFactors}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" aria-hidden /> Creating…
              </>
            ) : (
              "Create batch"
            )}
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form
          id={FORM_ID}
          onSubmit={form.handleSubmit((values) => onSubmit(values.company_factor_uuid))}
          className="flex flex-col gap-4"
        >
          <p className="text-sm text-label-secondary">
            {description ??
              "This company has no default factor. Name the factor this batch bills through."}
          </p>

          {noFactors ? (
            <p className="rounded-xl border border-dashed border-line bg-surface-card px-4 py-6 text-center text-sm text-label-secondary">
              No factors yet.{" "}
              <ScopedLink
                href="/company-settings/factoring"
                company={
                  targetCompanyUuid ? { kind: "companies", ids: [targetCompanyUuid] } : undefined
                }
                className="font-medium text-primary underline-offset-4 hover:underline"
                onClick={() => onOpenChange(false)}
              >
                Set up factoring
              </ScopedLink>{" "}
              to create batches.
            </p>
          ) : (
            <FormField
              control={form.control}
              name="company_factor_uuid"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Factor</FormLabel>
                  <Select
                    value={field.value || undefined}
                    onValueChange={field.onChange}
                    disabled={isLoadingFactors || isSubmitting}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full" onBlur={field.onBlur}>
                        <SelectValue
                          placeholder={isLoadingFactors ? "Loading factors…" : "Choose a factor"}
                        />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {factorOptions.map((option) => (
                        <SelectItem key={option.uuid} value={option.uuid}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}
        </form>
      </Form>
    </FormModal>
  );
}
