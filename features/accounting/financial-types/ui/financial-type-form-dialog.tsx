"use client";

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
import { Spinner } from "@/shared/ui/components/spinner";
import { Textarea } from "@/shared/ui/components/textarea";
import {
  CompanyField,
  setCompanyChoiceError,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { COMPANY_REQUIRED_MESSAGE, useSingleCompanyId, withCompanyUuid } from "@/shared/tenancy";
import type { FinancialTypeRead } from "@/shared/api/generated/models";

import {
  financialTypeFormSchema,
  financialTypeFormValuesToCreate,
  financialTypeFormValuesToUpdate,
  financialTypeToFormValues,
  type FinancialTypeFormValues,
} from "../lib/financial-type-form.schema";
import { FINANCIAL_TYPE_CATEGORY_LABELS, FINANCIAL_TYPE_CATEGORY_VALUES } from "../model/labels";
import {
  useCreateFinancialTypeMutation,
  useUpdateFinancialTypeMutation,
} from "../hooks/use-financial-type-mutations";

export interface FinancialTypeFormDialogProps {
  /** Provide an existing type to edit; omit for create mode. */
  financialType?: FinancialTypeRead | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Create only: the company to preset (the Create menu's "For company" pick). */
  defaultCompanyUuid?: string | null;
}

/**
 * Create / edit a financial type. The category is only settable at creation —
 * `FinancialTypeUpdate` doesn't accept it, so editing locks the field rather
 * than silently discarding a change.
 */
export function FinancialTypeFormDialog({
  financialType = null,
  open,
  onOpenChange,
  defaultCompanyUuid = null,
}: FinancialTypeFormDialogProps) {
  const isEdit = Boolean(financialType);
  const createMutation = useCreateFinancialTypeMutation();
  const updateMutation = useUpdateFinancialTypeMutation();
  const isSaving = createMutation.isPending || updateMutation.isPending;
  const singleCompanyId = useSingleCompanyId();

  const form = useForm<FinancialTypeFormValues>({
    resolver: zodResolver(financialTypeFormSchema),
    values: financialTypeToFormValues(financialType, defaultCompanyUuid),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      if (financialType) {
        await updateMutation.mutateAsync({
          typeUuid: financialType.uuid,
          data: financialTypeFormValuesToUpdate(values),
        });
        showSuccessToast("Financial type updated.");
      } else {
        if (!values.company_uuid) {
          form.setError("company_uuid", { type: "required", message: COMPANY_REQUIRED_MESSAGE });
          return;
        }
        await createMutation.mutateAsync(
          withCompanyUuid(
            financialTypeFormValuesToCreate(values),
            values.company_uuid,
            singleCompanyId,
          ),
        );
        showSuccessToast("Financial type created.");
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
          <DialogTitle>{isEdit ? "Edit financial type" : "New financial type"}</DialogTitle>
          <DialogDescription>
            Financial types name the money that moves on a settlement — what a charge or pay line is
            for.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {isEdit ? null : <CompanyField disabled={isSaving} />}
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor={field.name}>Name</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      id={field.name}
                      autoComplete="off"
                      placeholder="e.g. Trailer rental"
                      disabled={isSaving}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="category"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Category</FormLabel>
                  <FormControl>
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      disabled={isSaving || isEdit}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {FINANCIAL_TYPE_CATEGORY_VALUES.map((category) => (
                          <SelectItem key={category} value={category}>
                            {FINANCIAL_TYPE_CATEGORY_LABELS[category]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormControl>
                  {isEdit ? (
                    <FormDescription>The category is fixed once the type exists.</FormDescription>
                  ) : null}
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor={field.name}>Description</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      id={field.name}
                      rows={3}
                      placeholder="Optional notes about when this type applies."
                      disabled={isSaving}
                    />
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
                  "Create type"
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
