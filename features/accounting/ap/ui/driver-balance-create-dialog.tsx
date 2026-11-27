"use client";

import { useEffect, useRef } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";

import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";
import { CompanyField, EntitySelect, setCompanyChoiceError, showApiErrorToast } from "@/shared/ui";
import {
  COMPANY_REQUIRED_MESSAGE,
  useResetOnCompanyChange,
  useSingleCompanyId,
  useTargetCompanyUuid,
  withCompanyUuid,
} from "@/shared/tenancy";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Switch } from "@/shared/ui/components/switch";
import { Textarea } from "@/shared/ui/components/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconInfoCircle } from "@/shared/ui/icons";

import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { showSuccessToast } from "@/shared/ui";
import { type BalanceCreate, type BalanceRead } from "@/shared/api/generated/models";
import type { BalanceOwnerKind } from "../model/driver-balance";

import { useCreateDriverBalanceMutation } from "../hooks/use-driver-balance-mutations";
import {
  driverBalanceCreateFormSchemaChecked,
  type DriverBalanceCreateFormValues,
} from "../lib/driver-balance-form.schema";
import { DriverSelector } from "./driver-selector";

export interface DriverBalanceCreateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (balance: BalanceRead) => void;
  /** Which kind of balance this opens to create — set by the caller's own
   * context (the tab/page you're already in), never chosen inside the dialog. */
  ownerKind: BalanceOwnerKind;
  /** Lock the balance to this driver (driver-context create — hides the picker). Only meaningful when ownerKind is "driver". */
  driverUuid?: string;
  /** Display name for the locked driver. */
  driverName?: string;
  /** Lock the balance to this vendor (vendor-context create — hides the picker). Only meaningful when ownerKind is "vendor". */
  vendorUuid?: string;
  /** Display name for the locked vendor. */
  vendorName?: string;
  /** Vendor balances only: the company to preset (the Create menu's "For company" pick). */
  defaultCompanyUuid?: string | null;
}

const makeDefaults = (
  driverUuid = "",
  vendorUuid = "",
  companyUuid: string | null = null,
): DriverBalanceCreateFormValues => ({
  driver_uuid: driverUuid,
  vendor_uuid: vendorUuid,
  company_uuid: companyUuid ?? "",
  financial_type_uuid: "",
  // Repaying the company is the common case (a loan, an advance).
  is_refundable: false,
  opening_amount: "",
  total_installments: "",
  installment_amount: "",
  target_amount: "",
  description: "",
  notes: "",
});

export function DriverBalanceCreateDialog({
  open,
  onOpenChange,
  onCreated,
  ownerKind,
  driverUuid,
  driverName,
  vendorUuid,
  vendorName,
  defaultCompanyUuid = null,
}: DriverBalanceCreateDialogProps) {
  const createMutation = useCreateDriverBalanceMutation();
  const isLocked = Boolean(driverUuid || vendorUuid);

  const form = useForm<DriverBalanceCreateFormValues>({
    resolver: zodResolver(
      driverBalanceCreateFormSchemaChecked,
    ) as unknown as Resolver<DriverBalanceCreateFormValues>,
    defaultValues: makeDefaults(driverUuid, vendorUuid, defaultCompanyUuid),
    mode: "onSubmit",
  });
  const singleCompanyId = useSingleCompanyId();
  const isVendor = ownerKind === "vendor";
  // A vendor balance's type must be its company's own (or a global system one).
  const vendorCompanyUuid = useTargetCompanyUuid(form.watch("company_uuid") || null);
  useResetOnCompanyChange(form, ["financial_type_uuid"], "");

  // The dialog stays mounted while closed, so the form doesn't reset on its
  // own — without this, a half-typed field reappears the next time it opens.
  const wasOpen = useRef(open);
  useEffect(() => {
    if (open && !wasOpen.current) {
      form.reset(makeDefaults(driverUuid, vendorUuid, defaultCompanyUuid));
    }
    wasOpen.current = open;
  }, [open, driverUuid, vendorUuid, defaultCompanyUuid, form]);

  const isPending = createMutation.isPending;

  const onSubmit = async (values: DriverBalanceCreateFormValues) => {
    if (isVendor && !values.company_uuid) {
      form.setError("company_uuid", { type: "required", message: COMPANY_REQUIRED_MESSAGE });
      return;
    }
    // Exactly one of driver_uuid/vendor_uuid — omit the other rather than
    // sending it as `""`, which the backend's "exactly one" check would read
    // as "both set".
    const payload: BalanceCreate =
      ownerKind === "driver"
        ? {
            driver_uuid: values.driver_uuid,
            financial_type_uuid: values.financial_type_uuid,
            is_refundable: values.is_refundable,
          }
        : {
            vendor_uuid: values.vendor_uuid,
            financial_type_uuid: values.financial_type_uuid,
            is_refundable: values.is_refundable,
          };
    // Both are plain positives — `is_refundable` puts them on the right side of zero.
    if (values.opening_amount) payload.opening_amount = values.opening_amount;
    if (values.installment_amount) payload.installment_amount = values.installment_amount;
    if (values.target_amount) payload.target_amount = values.target_amount;
    if (values.total_installments) payload.total_installments = Number(values.total_installments);
    if (values.description) payload.description = values.description;
    if (values.notes) payload.notes = values.notes;

    try {
      const created = await createMutation.mutateAsync(
        isVendor ? withCompanyUuid(payload, values.company_uuid, singleCompanyId) : payload,
      );
      showSuccessToast(`${ownerKind === "driver" ? "Driver" : "Vendor"} balance created.`);
      form.reset(makeDefaults(driverUuid, vendorUuid, defaultCompanyUuid));
      onOpenChange(false);
      onCreated?.(created);
    } catch (error) {
      if (!setCompanyChoiceError(error, form.setError)) showApiErrorToast(error);
    }
  };

  const dialogTitle = `New ${ownerKind} balance`;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && isPending) return;
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="flex max-h-[90vh] w-full max-w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden rounded-3xl p-0 sm:max-w-[560px]"
      >
        <div className="flex h-[54px] shrink-0 items-center justify-between border-b border-line px-4 py-3">
          <DialogTitle className="text-xl leading-8 font-medium text-label capitalize">
            {dialogTitle}
          </DialogTitle>
          <DialogClose
            disabled={isPending}
            className="text-base leading-5 font-medium text-status-red outline-none disabled:opacity-60"
          >
            Close
          </DialogClose>
        </div>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            noValidate
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="flex flex-col gap-4 overflow-y-auto p-4">
              {isVendor ? <CompanyField disabled={isPending} /> : null}
              {isLocked ? (
                <div className="flex flex-col gap-1.5">
                  <span className="text-sm font-medium leading-none capitalize">{ownerKind}</span>
                  <div className="flex h-9 items-center rounded-md border bg-muted/40 px-3 text-sm font-medium">
                    {(ownerKind === "driver" ? driverName : vendorName) ?? "Selected"}
                  </div>
                </div>
              ) : ownerKind === "driver" ? (
                <FormField
                  control={form.control}
                  name="driver_uuid"
                  render={({ field }) => (
                    <FormItem className="relative">
                      <FormLabel>
                        Driver <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <DriverSelector
                          value={field.value || null}
                          onChange={(v) => field.onChange(v ?? "")}
                        />
                      </FormControl>
                      <FormMessage className="absolute left-0 top-full truncate text-xs leading-tight" />
                    </FormItem>
                  )}
                />
              ) : (
                <FormField
                  control={form.control}
                  name="vendor_uuid"
                  render={({ field }) => (
                    <FormItem className="relative">
                      <FormLabel>
                        Vendor <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <EntitySelect
                          entityType="vendor"
                          value={field.value || null}
                          onChange={(v) => field.onChange(v ?? "")}
                          placeholder="Select a vendor"
                        />
                      </FormControl>
                      <FormMessage className="absolute left-0 top-full truncate text-xs leading-tight" />
                    </FormItem>
                  )}
                />
              )}

              <div className="grid grid-cols-2 gap-3">
                <FormField
                  control={form.control}
                  name="financial_type_uuid"
                  render={({ field }) => (
                    <FormItem className="relative">
                      <FormLabel>
                        Type <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        {/* Balance types are FinancialTypes now (category `balance`),
                          so this is the shared picker rather than a fixed enum list.
                          Direction is deliberately NOT pre-filled from the type — per
                          the API it is always an explicit choice, because the wrong
                          value inverts who owes whom. */}
                        <EntitySelect
                          entityType="financial_type"
                          params={{
                            category: "balance",
                            companyUuid: isVendor ? vendorCompanyUuid : null,
                          }}
                          value={field.value || null}
                          onChange={(uuid) => field.onChange(uuid ?? "")}
                          disabled={isPending}
                          placeholder="Select type"
                        />
                      </FormControl>
                      <FormMessage className="absolute left-0 top-full truncate text-xs leading-tight" />
                    </FormItem>
                  )}
                />
              </div>

              {/* Who the money belongs to at the end. It decides the sign the
                  backend stores, cannot be changed later, and is the only thing
                  telling an escrow from an overpaid loan. */}
              <FormField
                control={form.control}
                name="is_refundable"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2.5">
                    <div className="flex flex-col gap-0.5">
                      <FormLabel className="capitalize">Goes back to the {ownerKind}</FormLabel>
                      <span className="text-xs text-label-secondary">
                        {field.value
                          ? "You hold their money — an escrow or deposit, handed back later."
                          : `The ${ownerKind} is repaying you — a loan, an advance, damage fronted.`}
                      </span>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        disabled={isPending}
                        aria-label={`This money goes back to the ${ownerKind}`}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-3">
                <FormField
                  control={form.control}
                  name="opening_amount"
                  render={({ field }) => (
                    <FormItem className="relative">
                      <FormLabel className="flex items-center gap-1">
                        Opening amount
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span
                              tabIndex={0}
                              className="focus-visible:ring-ring inline-flex cursor-default rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                            >
                              <IconInfoCircle className="size-3.5 text-label-tertiary" />
                            </span>
                          </TooltipTrigger>
                          <TooltipContent side="top" className="max-w-xs">
                            What is on the account today — $140,000 of truck loan, or 0 for an
                            escrow that starts empty. Always positive, and it can&apos;t be changed
                            later.
                          </TooltipContent>
                        </Tooltip>
                      </FormLabel>
                      <FormControl>
                        <Input {...field} inputMode="decimal" placeholder="0.00" />
                      </FormControl>
                      <FormMessage className="absolute left-0 top-full truncate text-xs leading-tight" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="target_amount"
                  render={({ field }) => (
                    <FormItem className="relative">
                      <FormLabel className="flex items-center gap-1">
                        Target amount
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span
                              tabIndex={0}
                              className="focus-visible:ring-ring inline-flex cursor-default rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                            >
                              <IconInfoCircle className="size-3.5 text-label-tertiary" />
                            </span>
                          </TooltipTrigger>
                          <TooltipContent side="top" className="max-w-xs">
                            Where it finishes. 0 pays a loan off; 2500 fills an escrow to $2,500.
                            The installments carry the distance between the two.
                          </TooltipContent>
                        </Tooltip>
                      </FormLabel>
                      <FormControl>
                        <Input {...field} inputMode="decimal" placeholder="0.00" />
                      </FormControl>
                      <FormMessage className="absolute left-0 top-full truncate text-xs leading-tight" />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <FormField
                  control={form.control}
                  name="total_installments"
                  render={({ field }) => (
                    <FormItem className="relative">
                      <FormLabel className="flex items-center gap-1">
                        Installments
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span
                              tabIndex={0}
                              className="focus-visible:ring-ring inline-flex cursor-default rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                            >
                              <IconInfoCircle className="size-3.5 text-label-tertiary" />
                            </span>
                          </TooltipTrigger>
                          <TooltipContent side="top" className="max-w-xs">
                            {/* The schedule derives from whichever of the two is given —
                              5 installments of a $2,500 distance is 5 × $500, and $700
                              each is 700/700/700/400. Neither means an open-ended
                              balance you recover by hand. */}
                            Give a count or an amount — the other is derived.
                          </TooltipContent>
                        </Tooltip>
                      </FormLabel>
                      <FormControl>
                        <Input {...field} inputMode="numeric" placeholder="Optional" />
                      </FormControl>
                      <FormMessage className="absolute left-0 top-full truncate text-xs leading-tight" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="installment_amount"
                  render={({ field }) => (
                    <FormItem className="relative">
                      <FormLabel>Installment amount</FormLabel>
                      <FormControl>
                        <Input {...field} inputMode="decimal" placeholder="Optional" />
                      </FormControl>
                      <FormMessage className="absolute left-0 top-full truncate text-xs leading-tight" />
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
            </div>

            <div className="flex shrink-0 justify-end gap-2 border-t border-line p-4">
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
                  "Create balance"
                )}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
