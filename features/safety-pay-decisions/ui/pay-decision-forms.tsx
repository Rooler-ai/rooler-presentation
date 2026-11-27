"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import {
  useForm,
  type FieldValues,
  type Path,
  type Resolver,
  type UseFormReturn,
} from "react-hook-form";

import type { PayDecisionRead } from "@/shared/api/generated/models";
import { getApiErrorMessage, httpStatusOf } from "@/shared/lib";
import { formatMoney } from "@/shared/lib/format";
import {
  PAY_DECISION_INSTALLMENTS_MAX,
  PAY_DECISION_INSTALLMENTS_MIN,
  payDecisionApproveFormSchema,
  payDecisionReasonFormSchema,
  payDecisionReverseFormSchema,
  type PayDecisionApproveFormValues,
  type PayDecisionReasonFormValues,
  type PayDecisionReverseFormValues,
} from "@/shared/schemas";
import { EntitySelect, FormModal } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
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
import { RadioGroup, RadioGroupItem } from "@/shared/ui/components/radio-group";
import { Label } from "@/shared/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Textarea } from "@/shared/ui/components/textarea";

import { usePayDecisionCommand } from "../hooks/use-pay-decisions";
import {
  asksLeaseUpFront,
  commandErrorField,
  isLeaseListConflict,
  isMinimumWageConflict,
  toApproveBody,
  toReverseBody,
} from "../lib/pay-decision-format";

const FOOTER_BUTTON = "h-9 rounded-[10px]";

interface CommandDialogProps {
  decision: PayDecisionRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Which of the two retry prompts (handoff 12 §4) approve's last 409 asked for. */
export type ApproveConflict = { kind: "lease" | "minimum_wage"; message: string };

/** An approve refusal the form answers with an input, else null. */
export const approveConflictOf = (error: unknown): ApproveConflict | null => {
  if (isLeaseListConflict(error)) return { kind: "lease", message: getApiErrorMessage(error, "") };
  if (isMinimumWageConflict(error)) {
    return { kind: "minimum_wage", message: getApiErrorMessage(error, "") };
  }
  return null;
};

/**
 * A refused command (409 wrong status, 422 input) has already been toasted by
 * the mutation; this also puts the backend's sentence under the field it is
 * about, when the form has one.
 */
function showRefusalInline<TValues extends FieldValues>(
  error: unknown,
  form: UseFormReturn<TValues>,
  fields: readonly Path<TValues>[],
) {
  const status = httpStatusOf(error);
  if (status !== 409 && status !== 422) return;
  const message = getApiErrorMessage(error, "");
  if (!message) return;
  const field = commandErrorField(message, fields);
  if (field) form.setError(field, { type: "server", message });
}

function DialogFooter({
  formId,
  label,
  isPending,
  onCancel,
}: {
  formId: string;
  label: string;
  isPending: boolean;
  onCancel: () => void;
}) {
  return (
    <>
      <Button type="button" variant="outline" className={FOOTER_BUTTON} onClick={onCancel}>
        Cancel
      </Button>
      <Button type="submit" form={formId} className={FOOTER_BUTTON} disabled={isPending}>
        {isPending ? "Saving…" : label}
      </Button>
    </>
  );
}

const approveDefaults = (
  decision: PayDecisionRead,
  amountChoice: PayDecisionApproveFormValues["amount_choice"],
): PayDecisionApproveFormValues => ({
  amount_choice: amountChoice,
  amount: "",
  reason: "",
  mode: "one_time",
  total_installments: "",
  vendor_uuid: null,
  bearer: decision.vendor ? "vendor" : "driver",
  lease_lists_charge: false,
  minimum_wage_reason: "",
});

/**
 * The approve form — the computed amount or another one (with a reason), and
 * for a charge in installments, charged to another business, or switched from
 * the owner-operator's preselected business back to the driver. The financial
 * type is the backend's default; it is not asked here.
 *
 * Opened two ways: "Another amount…" (`amountChoice: "other"`), or after the
 * one-click "Approve $X" came back with a lease / minimum-wage 409
 * (`initialConflict`, the computed amount kept). Those two 409s get their own
 * input: the lease confirmation (required once shown — and shown up front for
 * a lease / owner-operator charge whose lease check isn't "listed") and a
 * 10+ character minimum-wage reason. Every retry carries every answer given so
 * far; the 409's sentence shows once, in its box. Any other refusal is toasted
 * by the mutation (and put under its field when the form has one).
 */
export function ApproveDecisionDialog({
  decision,
  open,
  onOpenChange,
  amountChoice = "other",
  initialConflict = null,
}: CommandDialogProps & {
  amountChoice?: PayDecisionApproveFormValues["amount_choice"];
  initialConflict?: ApproveConflict | null;
}) {
  const formId = `pay-decision-approve-${decision.uuid}`;
  const command = usePayDecisionCommand(decision.uuid);
  // Each prompt asked so far, with the sentence that asked it.
  const [conflicts, setConflicts] = useState<ApproveConflict[]>([]);
  const form = useForm<PayDecisionApproveFormValues>({
    resolver: zodResolver(
      payDecisionApproveFormSchema,
    ) as unknown as Resolver<PayDecisionApproveFormValues>,
    defaultValues: approveDefaults(decision, amountChoice),
  });
  const isCharge = decision.direction === "charge";
  const watchedChoice = form.watch("amount_choice");
  const mode = form.watch("mode");

  useEffect(() => {
    if (open) {
      form.reset(approveDefaults(decision, amountChoice));
      setConflicts(initialConflict ? [initialConflict] : []);
    }
    // Reset on opening only; `decision` refetches while it's open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const leaseConflict = conflicts.find((conflict) => conflict.kind === "lease") ?? null;
  const wageConflict = conflicts.find((conflict) => conflict.kind === "minimum_wage") ?? null;
  const showLease = leaseConflict !== null || asksLeaseUpFront(decision);

  const submit = async (values: PayDecisionApproveFormValues) => {
    if (showLease && !values.lease_lists_charge) {
      form.setError("lease_lists_charge", {
        type: "custom",
        message: "Confirm the signed lease lists this charge.",
      });
      return;
    }
    if (wageConflict && values.minimum_wage_reason.trim().length < 10) {
      form.setError("minimum_wage_reason", {
        type: "custom",
        message: "Say why in at least 10 characters.",
      });
      return;
    }
    try {
      await command.mutateAsync({ command: "approve", body: toApproveBody(values, decision) });
      onOpenChange(false);
    } catch (error) {
      const conflict = approveConflictOf(error);
      if (conflict) {
        setConflicts((current) => [
          ...current.filter((entry) => entry.kind !== conflict.kind),
          conflict,
        ]);
        return;
      }
      showRefusalInline(error, form, ["amount", "reason", "total_installments"]);
    }
  };

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title="Approve"
      keepOnOutsidePress
      footer={
        <DialogFooter
          formId={formId}
          label="Approve"
          isPending={command.isPending}
          onCancel={() => onOpenChange(false)}
        />
      }
    >
      <Form {...form}>
        <form
          id={formId}
          onSubmit={form.handleSubmit(submit)}
          className="flex flex-col gap-4 text-sm/5"
        >
          <FormField
            control={form.control}
            name="amount_choice"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Amount</FormLabel>
                <FormControl>
                  <RadioGroup
                    value={field.value}
                    onValueChange={field.onChange}
                    className="flex flex-col gap-2"
                  >
                    <Label className="flex items-center gap-2 font-normal">
                      <RadioGroupItem value="computed" />
                      As computed: {formatMoney(decision.computed_amount)}
                    </Label>
                    <Label className="flex items-center gap-2 font-normal">
                      <RadioGroupItem value="other" />
                      Another amount
                    </Label>
                  </RadioGroup>
                </FormControl>
              </FormItem>
            )}
          />

          {watchedChoice === "other" ? (
            <>
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>New amount ($)</FormLabel>
                    <FormControl>
                      <Input {...field} inputMode="decimal" placeholder="12.50" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="reason"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Why is the amount different?</FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        placeholder="First speeding this year; halved after the coaching call."
                        className="min-h-20 resize-none"
                      />
                    </FormControl>
                    <FormDescription>Kept on the decision for good.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </>
          ) : null}

          {isCharge && decision.vendor ? (
            <FormField
              control={form.control}
              name="bearer"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Charge</FormLabel>
                  <FormControl>
                    <RadioGroup
                      value={field.value}
                      onValueChange={field.onChange}
                      className="flex flex-col gap-2"
                    >
                      <Label className="flex items-center gap-2 font-normal">
                        <RadioGroupItem value="vendor" />
                        {decision.vendor?.name ?? "The business"}
                      </Label>
                      <Label className="flex items-center gap-2 font-normal">
                        <RadioGroupItem value="driver" />
                        The driver
                      </Label>
                    </RadioGroup>
                  </FormControl>
                </FormItem>
              )}
            />
          ) : null}

          {isCharge ? (
            <>
              <FormField
                control={form.control}
                name="mode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>How it is taken</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="one_time">One deduction</SelectItem>
                        <SelectItem value="installments">Installments</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {mode === "installments" ? (
                <FormField
                  control={form.control}
                  name="total_installments"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Number of installments</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          inputMode="numeric"
                          placeholder={`${PAY_DECISION_INSTALLMENTS_MIN}–${PAY_DECISION_INSTALLMENTS_MAX}`}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ) : null}
              <FormField
                control={form.control}
                name="vendor_uuid"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {decision.vendor
                        ? "Charge a different business (optional)"
                        : "Charge a vendor instead (optional)"}
                    </FormLabel>
                    <FormControl>
                      <EntitySelect
                        entityType="vendor"
                        value={field.value}
                        onChange={field.onChange}
                        placeholder={
                          decision.vendor ? "Keep the choice above" : "The driver bears it"
                        }
                        allowNone
                      />
                    </FormControl>
                    <FormDescription>
                      An owner-operator&apos;s business: one deduction on its bill.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </>
          ) : null}

          {showLease ? (
            <div className="flex flex-col gap-2 rounded-xl border border-accent-orange/30 bg-accent-orange/5 p-3">
              <p className="text-accent-orange">
                {leaseConflict?.message ??
                  "A lease or owner-operator charge has to be listed in the signed lease, with how it's computed (49 CFR 376.12(h))."}
              </p>
              <FormField
                control={form.control}
                name="lease_lists_charge"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Label className="flex items-start gap-2 font-normal">
                        <Checkbox
                          className="mt-0.5"
                          checked={field.value}
                          onCheckedChange={(checked) => field.onChange(checked === true)}
                        />
                        The signed lease lists this charge and how it&apos;s computed.
                      </Label>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          ) : null}

          {wageConflict ? (
            <div className="flex flex-col gap-2 rounded-xl border border-accent-orange/30 bg-accent-orange/5 p-3">
              <p className="text-accent-orange">{wageConflict.message}</p>
              <FormField
                control={form.control}
                name="minimum_wage_reason"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Why approve it anyway?</FormLabel>
                    <FormControl>
                      <Textarea {...field} className="min-h-20 resize-none" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          ) : null}

          <p className="text-label-tertiary">
            {isCharge
              ? "The charge goes on the driver's next settlement and the driver gets a notice."
              : "The money goes back on the driver's next settlement."}
          </p>
        </form>
      </Form>
    </FormModal>
  );
}

const REASON_COPY = {
  waive: {
    title: "Waive",
    label: "Why is nothing charged?",
    placeholder: "Event was reviewed again; the driver followed the posted limit.",
    submit: "Waive",
    note: "Nothing is charged or paid. The reason stays on the decision.",
  },
  reopen: {
    title: "Reopen",
    label: "Why reopen it?",
    placeholder: "Waived by mistake — the event was confirmed.",
    submit: "Reopen",
    note: "It goes back to To decide. An approved charge not yet on a settlement is taken back.",
  },
} as const;

/** "Waive" / "Reopen" — a reason of 10+ characters. */
export function ReasonDecisionDialog({
  decision,
  command: kind,
  open,
  onOpenChange,
}: CommandDialogProps & { command: "waive" | "reopen" }) {
  const formId = `pay-decision-${kind}-${decision.uuid}`;
  const copy = REASON_COPY[kind];
  const command = usePayDecisionCommand(decision.uuid);
  const form = useForm<PayDecisionReasonFormValues>({
    resolver: zodResolver(
      payDecisionReasonFormSchema,
    ) as unknown as Resolver<PayDecisionReasonFormValues>,
    defaultValues: { reason: "" },
  });

  useEffect(() => {
    if (!open) form.reset({ reason: "" });
  }, [open, form]);

  const submit = async (values: PayDecisionReasonFormValues) => {
    try {
      await command.mutateAsync({ command: kind, body: { reason: values.reason } });
      onOpenChange(false);
    } catch (error) {
      showRefusalInline(error, form, ["reason"]);
    }
  };

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title={copy.title}
      keepOnOutsidePress
      footer={
        <DialogFooter
          formId={formId}
          label={copy.submit}
          isPending={command.isPending}
          onCancel={() => onOpenChange(false)}
        />
      }
    >
      <Form {...form}>
        <form
          id={formId}
          onSubmit={form.handleSubmit(submit)}
          className="flex flex-col gap-4 text-sm/5"
        >
          <FormField
            control={form.control}
            name="reason"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{copy.label}</FormLabel>
                <FormControl>
                  <Textarea
                    {...field}
                    placeholder={copy.placeholder}
                    className="min-h-24 resize-none"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <p className="text-label-tertiary">{copy.note}</p>
        </form>
      </Form>
    </FormModal>
  );
}

/**
 * "Reverse" — proposes a NEW decision of kind reversal (201) for everything not
 * reversed yet, or part of it; `onReversed` opens it.
 */
export function ReverseDecisionDialog({
  decision,
  open,
  onOpenChange,
  onReversed,
}: CommandDialogProps & { onReversed: (reversal: PayDecisionRead) => void }) {
  const formId = `pay-decision-reverse-${decision.uuid}`;
  const command = usePayDecisionCommand(decision.uuid);
  const form = useForm<PayDecisionReverseFormValues>({
    resolver: zodResolver(
      payDecisionReverseFormSchema,
    ) as unknown as Resolver<PayDecisionReverseFormValues>,
    defaultValues: { amount: "", reason: "" },
  });

  useEffect(() => {
    if (!open) form.reset({ amount: "", reason: "" });
  }, [open, form]);

  const submit = async (values: PayDecisionReverseFormValues) => {
    try {
      const reversal = await command.mutateAsync({
        command: "reverse",
        body: toReverseBody(values),
      });
      onOpenChange(false);
      onReversed(reversal);
    } catch (error) {
      showRefusalInline(error, form, ["amount", "reason"]);
    }
  };

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title="Reverse"
      keepOnOutsidePress
      footer={
        <DialogFooter
          formId={formId}
          label="Propose the reversal"
          isPending={command.isPending}
          onCancel={() => onOpenChange(false)}
        />
      }
    >
      <Form {...form}>
        <form
          id={formId}
          onSubmit={form.handleSubmit(submit)}
          className="flex flex-col gap-4 text-sm/5"
        >
          <FormField
            control={form.control}
            name="amount"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Amount to reverse ($, optional)</FormLabel>
                <FormControl>
                  <Input {...field} inputMode="decimal" placeholder="All of it" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="reason"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Why reverse it?</FormLabel>
                <FormControl>
                  <Textarea
                    {...field}
                    placeholder="The event was given to another driver after payroll ran."
                    className="min-h-24 resize-none"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <p className="text-label-tertiary">
            This proposes a reversal, decided like any other decision. Approving it moves the money
            back.
          </p>
        </form>
      </Form>
    </FormModal>
  );
}
