"use client";

import { Fragment, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { paymentFormSchema, type PaymentFormValues, type PaymentKind } from "@/shared/schemas";
import { cn } from "@/shared/lib/cn";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Input } from "@/shared/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Textarea } from "@/shared/ui/components/textarea";
import {
  EntitySelect,
  FloatingLabel,
  floatingFieldInputClassName,
  floatingFieldSelectClassName,
} from "@/shared/ui";

import type { TripDriver } from "../../model/types";

/**
 * Dialog tab = financial-type category, mapped to the trip-scoped line
 * endpoints (BAC-285) — including accessory, so the load page never touches
 * `/accounting/*` (dispatchers lack those permissions).
 */
export type PaymentTab = "pay" | "charge" | "accessory";

const TABS: Array<{ value: PaymentTab; label: string; kind: PaymentKind; category: string }> = [
  { value: "pay", label: "Pay", kind: "pay", category: "pay" },
  { value: "charge", label: "Charge", kind: "charge", category: "deduction" },
  { value: "accessory", label: "Accessory", kind: "accessory", category: "accessory" },
];

const emptyValues = (driverUuid: string): PaymentFormValues => ({
  driver_uuid: driverUuid,
  financial_type_uuid: "",
  driver_amount: "",
  adds_to_rate: false,
  amount: "",
  note: "",
});

const inputClassName = floatingFieldInputClassName;
const selectClassName = floatingFieldSelectClassName;

export interface PaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Trip crew — the driver selector renders only when there is more than one. */
  drivers: TripDriver[];
  /** Pre-filled line being edited; null = create mode. */
  initial?: { tab: PaymentTab; values: PaymentFormValues } | null;
  isPending?: boolean;
  onSubmit: (tab: PaymentTab, values: PaymentFormValues) => void;
}

/**
 * Payment dialog (Figma 512:23422 Pay / 512:23859 Charge): Pay adds a bonus to
 * the driver's earnings, Charge deducts from them. A single Amount field —
 * mirroring the trip pay/charge-line API. Kind is locked while editing (a
 * saved line can't hop between pay and charge).
 */
export function PaymentDialog({
  open,
  onOpenChange,
  drivers,
  initial = null,
  isPending = false,
  onSubmit,
}: PaymentDialogProps) {
  const [tab, setTab] = useState<PaymentTab>("pay");
  const defaultDriverUuid =
    drivers.find((driver) => driver.is_primary)?.uuid ?? drivers[0]?.uuid ?? "";

  const form = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentFormSchema),
    defaultValues: emptyValues(defaultDriverUuid),
  });

  useEffect(() => {
    if (open) {
      setTab(initial?.tab ?? "pay");
      form.reset(initial?.values ?? emptyValues(defaultDriverUuid));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only on open
  }, [open]);

  // A saved line can't hop between pay and charge — the API keeps them apart.
  const kindLocked = initial !== null;

  const activeTab = TABS.find((t) => t.value === tab) ?? TABS[0]!;
  const kind = activeTab.kind;

  const switchTab = (next: PaymentTab) => {
    if (next === tab || kindLocked) return;
    setTab(next);
    // Each tab scopes to its own financial-type category — a stale pick must
    // not leak across.
    form.setValue("financial_type_uuid", "", { shouldValidate: false });
    form.clearErrors("financial_type_uuid");
  };

  const note = form.watch("note");

  const submit = form.handleSubmit((values) => {
    // Required in both modes — the schema can't see the mode, so it is enforced
    // here. Editing a line the old create dropped the type from is exactly when
    // this matters.
    if (!values.financial_type_uuid) {
      form.setError("financial_type_uuid", { type: "required", message: "Type is required" });
      return;
    }
    onSubmit(tab, values);
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="gap-0 rounded-3xl p-0 sm:max-w-[440px]"
      >
        <div className="flex h-[54px] items-center justify-between border-b border-line px-4 py-3">
          <DialogTitle className="text-xl leading-8 font-medium text-label">Payment</DialogTitle>
          <DialogClose className="text-base leading-5 font-medium text-status-red outline-none">
            Close
          </DialogClose>
        </div>

        <Form {...form}>
          <form onSubmit={(e) => void submit(e)} noValidate>
            <div className="flex flex-col gap-3 border-b border-line p-4">
              <div className="flex items-center gap-2 self-start rounded-[14px] border border-line bg-surface-secondary p-1">
                {TABS.map((tabDef, index) => (
                  <Fragment key={tabDef.value}>
                    {index > 0 ? <div className="h-4 w-px bg-line" /> : null}
                    <button
                      type="button"
                      onClick={() => switchTab(tabDef.value)}
                      disabled={kindLocked && tab !== tabDef.value}
                      className={cn(
                        "flex h-8 min-w-[72px] items-center justify-center rounded-[10px] px-2 text-sm text-label transition-all disabled:opacity-50",
                        tab === tabDef.value
                          ? "bg-surface font-semibold shadow-[0px_1px_8px_0px_rgba(137,134,134,0.25)]"
                          : "font-medium",
                      )}
                    >
                      {tabDef.label}
                    </button>
                  </Fragment>
                ))}
              </div>

              <div className="flex flex-col gap-2">
                {drivers.length > 1 ? (
                  <FormField
                    control={form.control}
                    name="driver_uuid"
                    render={({ field }) => (
                      <FormItem className="group relative">
                        <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false}>
                          Driver
                        </FloatingLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl>
                            <SelectTrigger
                              className={cn(selectClassName, field.value && "pt-[22px] pb-2")}
                            >
                              <SelectValue placeholder="" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {drivers.map((driver) => (
                              <SelectItem key={driver.uuid} value={driver.uuid}>
                                {driver.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ) : null}

                {/* The tab picks the category; this picks the type within it.
                    Editable in both modes now: the read model returns
                    `financial_type` and the update bodies accept
                    `financial_type_uuid`, so a line created before that (they
                    came back untyped) can be given its type here. */}
                <FormField
                  control={form.control}
                  name="financial_type_uuid"
                  render={({ field }) => (
                    <FormItem className="group relative">
                      <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false}>
                        Type
                      </FloatingLabel>
                      <FormControl>
                        <EntitySelect
                          entityType="financial_type"
                          params={{ category: activeTab.category }}
                          value={field.value || null}
                          onChange={(uuid) => field.onChange(uuid ?? "")}
                          placeholder=""
                          className={cn(selectClassName, field.value && "pt-[22px] pb-2")}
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
                    <FormItem className="group relative">
                      <FloatingLabel floated={Boolean(field.value)}>Amount</FloatingLabel>
                      <FormControl>
                        <Input inputMode="decimal" className={inputClassName} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {tab === "accessory" ? (
                  <>
                    {/* `amount` above is what the accessorial is worth; this is
                        the driver's cut of it, and what payroll actually pays.
                        Blank means they get all of it. */}
                    <FormField
                      control={form.control}
                      name="driver_amount"
                      render={({ field }) => (
                        <FormItem className="group relative">
                          <FloatingLabel floated={Boolean(field.value)}>
                            Driver&apos;s cut
                          </FloatingLabel>
                          <FormControl>
                            <Input inputMode="decimal" className={inputClassName} {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="adds_to_rate"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-center gap-2.5 rounded-[14px] border border-line px-3 py-2.5">
                          <FormControl>
                            <Checkbox
                              checked={field.value ?? false}
                              onCheckedChange={(checked) => field.onChange(checked === true)}
                            />
                          </FormControl>
                          <div className="flex flex-col">
                            <span className="text-sm font-medium text-label">Bill the broker</span>
                            <span className="text-xs text-label-secondary">
                              Adds it on top of the load rate. The rate itself never changes.
                            </span>
                          </div>
                        </FormItem>
                      )}
                    />
                  </>
                ) : null}

                <FormField
                  control={form.control}
                  name="note"
                  render={({ field }) => (
                    <FormItem className="group relative">
                      <FormLabel
                        className={cn(
                          "pointer-events-none absolute left-3 z-10 font-medium text-label-secondary transition-all duration-150",
                          note
                            ? "top-1.5 text-xs leading-[18px]"
                            : "top-3 text-sm leading-5 group-focus-within:top-1.5 group-focus-within:text-xs group-focus-within:leading-[18px]",
                        )}
                      >
                        Note
                      </FormLabel>
                      <FormControl>
                        <Textarea
                          className="h-[110px] resize-none rounded-[14px] border-line px-3 pt-6 pb-2 text-sm font-medium text-label shadow-none"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 p-4">
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="h-9 w-25 rounded-xl border border-line bg-surface text-sm font-medium text-label hover:bg-surface-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isPending}
                className={cn(
                  "h-9 w-25 rounded-xl text-sm font-medium text-white disabled:opacity-60",
                  kind === "pay"
                    ? "bg-primary hover:bg-primary/75"
                    : "bg-accent-red hover:bg-accent-red/90",
                )}
              >
                {initial ? "Save" : `Add ${activeTab.label.toLowerCase()}`}
              </button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
