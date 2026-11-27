"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import {
  FUEL_CARD_NETWORK_LABELS,
  FUEL_CARD_NETWORK_VALUES,
  FUEL_PRODUCT_LABELS,
  FUEL_PRODUCT_VALUES,
} from "@/entities/fuel";
import type {
  FuelCardNetwork,
  FuelProduct,
  FuelTransactionCreate,
} from "@/shared/api/generated/models";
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
import { CompanyField, DateField, setCompanyChoiceError, showApiErrorToast } from "@/shared/ui";
import { companyUuidSchema, useSingleCompanyId, withCompanyUuid } from "@/shared/tenancy";

import { useCreateFuelTransactionMutation } from "../hooks/use-fuel-transaction-mutations";

const moneyString = z
  .string()
  .trim()
  .regex(/^\d*\.?\d*$/, "Numbers only")
  .optional();

const manualEntrySchema = z.object({
  // Optional on purpose: the backend files the purchase under the card holder's
  // company on the purchase date and falls back to this one (or the single
  // selected company) only when the card resolves to none — else the row is
  // kept unassigned, which the queue surfaces. `""` = no fallback.
  company_uuid: companyUuidSchema(false),
  provider: z.enum(FUEL_CARD_NETWORK_VALUES as [FuelCardNetwork, ...FuelCardNetwork[]]),
  card_number: z.string().trim().min(1, "Card number is required").max(32),
  product: z.enum(FUEL_PRODUCT_VALUES as [FuelProduct, ...FuelProduct[]]),
  transaction_at: z.string().min(1, "Set the purchase date — it resolves the card holder"),
  quantity: moneyString,
  unit_price: moneyString,
  retail_amount: moneyString,
  discount_amount: moneyString,
  fee_amount: moneyString,
  net_amount: z
    .string()
    .trim()
    .min(1, "Net amount is required")
    .regex(/^\d*\.?\d+$/, "Numbers only"),
  station_name: z.string().trim().max(200).optional(),
  city: z.string().trim().max(100).optional(),
  state: z.string().trim().max(50).optional(),
  odometer: z.string().trim().regex(/^\d*$/, "Whole number").optional(),
});

type ManualEntryValues = z.infer<typeof manualEntrySchema>;

const orNull = (value: string | undefined): string | null =>
  value && value.trim() ? value.trim() : null;

const EMPTY_VALUES: ManualEntryValues = {
  company_uuid: "",
  provider: "other",
  card_number: "",
  product: "ulsd",
  transaction_at: "",
  quantity: "",
  unit_price: "",
  retail_amount: "",
  discount_amount: "",
  fee_amount: "",
  net_amount: "",
  station_name: "",
  city: "",
  state: "",
  odometer: "",
};

export interface FuelTransactionFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Hand-enter a purchase — a lost receipt, or a network we have no adapter for.
 * The backend runs the same card-first matching the importer uses, so it
 * resolves to whoever held the card at `transaction_at`.
 *
 * Create-only by design: a posted purchase is a statement line, so the fields
 * below are never edited after the fact. The two things an operator *can*
 * change — whose purchase it is and who pays — have their own endpoints and
 * live in `EditFuelTransactionDialog`.
 */
export function FuelTransactionFormDialog({ open, onOpenChange }: FuelTransactionFormDialogProps) {
  const createMutation = useCreateFuelTransactionMutation();
  // Under one company the backend defaults to it, so `company_uuid` is sent
  // only when the picked fallback differs (triage M7).
  const singleCompanyId = useSingleCompanyId();

  const form = useForm<ManualEntryValues>({
    resolver: zodResolver(manualEntrySchema),
    defaultValues: EMPTY_VALUES,
  });

  const onSubmit = (values: ManualEntryValues) => {
    const body: FuelTransactionCreate = {
      provider: values.provider,
      card_number: values.card_number,
      product: values.product,
      transaction_at: values.transaction_at,
      quantity: orNull(values.quantity),
      unit_price: orNull(values.unit_price),
      retail_amount: orNull(values.retail_amount),
      discount_amount: orNull(values.discount_amount),
      fee_amount: orNull(values.fee_amount),
      net_amount: values.net_amount,
      station_name: orNull(values.station_name),
      city: orNull(values.city),
      state: orNull(values.state),
      odometer: values.odometer?.trim() ? Number(values.odometer) : null,
    };

    createMutation.mutate(withCompanyUuid(body, values.company_uuid, singleCompanyId), {
      onSuccess: () => {
        toast.success("Purchase added");
        form.reset(EMPTY_VALUES);
        onOpenChange(false);
      },
      onError: (error) => {
        // A "needs exactly one company" 422 lands on the company field; anything
        // else (403 on an inaccessible company, validation) goes to the toast.
        if (!setCompanyChoiceError(error, form.setError)) {
          showApiErrorToast(error, "Failed to add the purchase");
        }
      },
    });
  };

  const textField = (
    name: keyof ManualEntryValues,
    label: string,
    placeholder = "",
    inputMode: "text" | "decimal" | "numeric" = "text",
  ) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Input placeholder={placeholder} inputMode={inputMode} {...field} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Add fuel purchase</DialogTitle>
          <DialogDescription>
            For a lost receipt or a network without an import feed. The purchase attributes to
            whoever held the card on the purchase date.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {/* Renders nothing under one company; under several it is the
                fallback for a card no holder files — "Resolve from the card"
                leaves the purchase unassigned when the card resolves to none. */}
            <CompanyField
              label="Fallback company"
              allowNone
              noneLabel="Resolve from the card"
              description="Used only when the card had no holder on the purchase date; otherwise the holder's company files it."
            />
            <div className="grid grid-cols-2 gap-6">
              <FormField
                control={form.control}
                name="provider"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Network</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {FUEL_CARD_NETWORK_VALUES.map((network) => (
                          <SelectItem key={network} value={network}>
                            {FUEL_CARD_NETWORK_LABELS[network]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {textField("card_number", "Card number", "7083051234567890123")}
            </div>

            <div className="grid grid-cols-2 gap-6">
              <FormField
                control={form.control}
                name="product"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Product</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {FUEL_PRODUCT_VALUES.map((product) => (
                          <SelectItem key={product} value={product}>
                            {FUEL_PRODUCT_LABELS[product]}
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
                name="transaction_at"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Purchase date</FormLabel>
                    <FormControl>
                      <DateField value={field.value} onChange={field.onChange} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-3 gap-6">
              {textField("quantity", "Gallons", "0.00", "decimal")}
              {textField("unit_price", "Price / gal", "0.000", "decimal")}
              {textField("retail_amount", "Pump total", "0.00", "decimal")}
            </div>

            <div className="grid grid-cols-3 gap-6">
              {textField("discount_amount", "Discount", "0.00", "decimal")}
              {textField("fee_amount", "Fees", "0.00", "decimal")}
              {textField("net_amount", "Net (invoiced)", "0.00", "decimal")}
            </div>

            <div className="grid grid-cols-3 gap-6">
              {textField("station_name", "Station", "Love's #512")}
              {textField("city", "City", "Amarillo")}
              {textField("state", "State", "TX")}
            </div>

            {textField("odometer", "Odometer", "Optional", "numeric")}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={createMutation.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? "Adding…" : "Add purchase"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
