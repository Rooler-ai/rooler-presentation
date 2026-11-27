"use client";

import { type ChangeEvent } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@/shared/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/components/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { EntitySelect } from "@/shared/ui";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";
import { RadioGroup, RadioGroupItem } from "@/shared/ui/components/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Spinner } from "@/shared/ui/components/spinner";
import { Textarea } from "@/shared/ui/components/textarea";
import { DateTimePicker } from "@/shared/ui/datetime-picker";
import { showErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";
import { getErrorMessage } from "@/shared/lib/errors";
import type { TransactionRead } from "@/shared/api/generated/models";

import {
  DIRECTION_LABELS,
  DIRECTION_VALUES,
  transactionDefaultValues,
  transactionFormSchema,
  transactionFormValuesToCreate,
  type TransactionFormValues,
} from "../lib/transaction-form.schema";
import { useCreateTransactionMutation } from "../hooks/use-transactions-mutations";
import { useTransactionCategoriesQuery } from "../hooks/use-transaction-categories-query";

export interface TransactionFormProps {
  onSuccess?: (transaction: TransactionRead) => void;
}

const filterDecimal = (onChange: (value: string) => void) => (e: ChangeEvent<HTMLInputElement>) =>
  onChange(e.target.value.replace(/[^\d.]/g, ""));

export const TransactionForm = ({ onSuccess }: TransactionFormProps) => {
  const createMutation = useCreateTransactionMutation();
  const { options: categoryOptions, isLoading: isCategoriesLoading } =
    useTransactionCategoriesQuery();

  const form = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionFormSchema) as unknown as Resolver<TransactionFormValues>,
    defaultValues: transactionDefaultValues(),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const isSaving = createMutation.isPending;

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      const created = await createMutation.mutateAsync(transactionFormValuesToCreate(values));
      form.reset(transactionDefaultValues());
      showSuccessToast("Transaction created.");
      onSuccess?.(created);
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  });

  return (
    <Card className="rounded-2xl">
      <CardHeader className="space-y-1">
        <CardTitle className="text-lg m-0">Create transaction</CardTitle>
        <CardDescription>Add a manual journal entry to the ledger.</CardDescription>
      </CardHeader>
      <Form {...form}>
        <form onSubmit={handleSubmit} noValidate>
          <CardContent className="space-y-6">
            <div className="grid max-w-2xl gap-6 md:grid-cols-2">
              <FormField
                control={form.control}
                name="transaction_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Transaction date</FormLabel>
                    <FormControl>
                      <DateTimePicker
                        date={field.value}
                        onDateChange={field.onChange}
                        placeholder="Select a date"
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
                    <FormLabel htmlFor={field.name}>Amount</FormLabel>
                    <FormControl>
                      <Input
                        id={field.name}
                        inputMode="decimal"
                        autoComplete="off"
                        placeholder="0.00"
                        disabled={isSaving}
                        className="rounded-md"
                        value={field.value}
                        onChange={filterDecimal(field.onChange)}
                        onBlur={field.onBlur}
                        name={field.name}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="category_uuid"
                render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel htmlFor={field.name}>Category</FormLabel>
                    <FormControl>
                      <Select
                        key={field.value}
                        value={field.value || undefined}
                        onValueChange={field.onChange}
                        disabled={isSaving || isCategoriesLoading}
                      >
                        <SelectTrigger id={field.name} className="rounded-md">
                          <SelectValue
                            placeholder={
                              isCategoriesLoading ? "Loading categories…" : "Select a category"
                            }
                          />
                        </SelectTrigger>
                        <SelectContent>
                          {categoryOptions.map((category) => (
                            <SelectItem key={category.uuid} value={category.uuid}>
                              {category.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="direction"
                render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Direction</FormLabel>
                    <FormControl>
                      <RadioGroup
                        value={field.value}
                        onValueChange={field.onChange}
                        disabled={isSaving}
                        className="flex flex-wrap gap-6 pt-1"
                      >
                        {DIRECTION_VALUES.map((direction) => (
                          <div key={direction} className="flex items-center gap-2">
                            <RadioGroupItem value={direction} id={`direction-${direction}`} />
                            <Label
                              htmlFor={`direction-${direction}`}
                              className="cursor-pointer font-normal"
                            >
                              {DIRECTION_LABELS[direction]}
                            </Label>
                          </div>
                        ))}
                      </RadioGroup>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Attribution (optional): lands the entry in the unit's P&L —
                  per-driver / per-truck analytics read these. */}
              {(["driver", "truck", "trailer"] as const).map((entity) => (
                <FormField
                  key={entity}
                  control={form.control}
                  name={`${entity}_uuid` as const}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel htmlFor={field.name}>
                        {entity === "driver" ? "Driver" : entity === "truck" ? "Truck" : "Trailer"}
                        {" (optional)"}
                      </FormLabel>
                      <FormControl>
                        <EntitySelect
                          entityType={entity}
                          value={field.value}
                          onChange={(uuid) => field.onChange(uuid ?? null)}
                          disabled={isSaving}
                          placeholder="Not attributed"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ))}

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel htmlFor={field.name}>Description</FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        id={field.name}
                        rows={3}
                        placeholder="Optional notes about this transaction."
                        disabled={isSaving}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="flex gap-2">
              <Button type="submit" disabled={isSaving} aria-label="Create transaction">
                {isSaving ? (
                  <>
                    <Spinner className="me-2 size-4" aria-hidden />
                    Saving…
                  </>
                ) : (
                  "Create transaction"
                )}
              </Button>
            </div>
          </CardContent>
        </form>
      </Form>
    </Card>
  );
};
