"use client";

import { useEffect } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { stateReturnPolicyFormSchema, type StateReturnPolicyFormValues } from "@/shared/schemas";
import { EditTextField, FormModal, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { RadioGroup, RadioGroupItem } from "@/shared/ui/components/radio-group";
import { Spinner } from "@/shared/ui/components/spinner";
import { cn } from "@/shared/lib/cn";

import { useSaveReportReturnPolicySettingMutation } from "../../hooks/use-report-return-settings";
import type { ReportReturnRow } from "./report-returns-lib";

const FORM_ID = "report-return-policy-form";

const valuesOf = (row: ReportReturnRow | null): StateReturnPolicyFormValues => ({
  policy: row && row.answer !== "unanswered" ? row.answer : "",
  agency_email: row?.agencyEmail ?? "",
  agency_name: row?.agencyName ?? "",
});

/**
 * Edit one state's answer: does it ask for the signed roadside report back?
 * Same form as the close-out's inline question (`stateReturnPolicyFormSchema` —
 * "asks" needs the agency's email, since the report can't be sent without one).
 * Saves straight away (`PUT …/report-return-policies/{state_code}`).
 */
export function ReportReturnPolicyDialog({
  row,
  open,
  onOpenChange,
}: {
  /** The state being edited — kept while the dialog animates closed. */
  row: ReportReturnRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const save = useSaveReportReturnPolicySettingMutation();
  const form = useForm<StateReturnPolicyFormValues>({
    resolver: zodResolver(
      stateReturnPolicyFormSchema,
    ) as unknown as Resolver<StateReturnPolicyFormValues>,
    defaultValues: valuesOf(row),
  });
  const policy = useWatch({ control: form.control, name: "policy" });

  useEffect(() => {
    if (open) form.reset(valuesOf(row));
  }, [open, row, form]);

  const stateName = row?.stateName ?? "the state";

  const onSubmit = (values: StateReturnPolicyFormValues) => {
    if (!row || values.policy === "") return;
    const asks = values.policy === "asks";
    save.mutate(
      {
        stateCode: row.stateCode,
        body: {
          policy: values.policy,
          agency_email: asks ? values.agency_email : null,
          agency_name: asks && values.agency_name ? values.agency_name : null,
        },
      },
      {
        onSuccess: (saved) => {
          const updated = saved.reports_updated ?? 0;
          const tail =
            updated > 0 ? ` ${updated} signed report${updated === 1 ? "" : "s"} updated.` : "";
          showSuccessToast(
            (asks
              ? `Saved: ${stateName} asks for signed reports back.`
              : `Saved: ${stateName} doesn't ask. Signed reports stay on file.`) + tail,
          );
          onOpenChange(false);
        },
        onError: (error) => showApiErrorToast(error, "Couldn't save the answer."),
      },
    );
  };

  const choices = [
    {
      value: "asks",
      label: `Yes, ${stateName} asks`,
      hint: "Email the signed report to the agency.",
    },
    { value: "does_not_ask", label: "No, keep it on file", hint: "Nothing is sent." },
  ] as const;

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title={`Does ${stateName} ask for signed reports back?`}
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
            disabled={save.isPending}
          >
            {save.isPending ? <Spinner className="size-4" /> : null}
            Save
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form
          id={FORM_ID}
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-3"
          noValidate
        >
          <p className="text-sm/5 text-label-secondary">
            Saved for every {stateName} inspection. Signed reports from {stateName} that
            haven&apos;t been sent yet follow the new answer.
          </p>
          <FormField
            control={form.control}
            name="policy"
            render={({ field }) => (
              <FormItem className="flex flex-col gap-1.5">
                <FormControl>
                  <RadioGroup
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={save.isPending}
                    aria-label={`Does ${stateName} ask for the signed report back?`}
                    className="grid grid-cols-1 gap-1.5 sm:grid-cols-2"
                  >
                    {choices.map((choice) => {
                      const id = `${FORM_ID}-${choice.value}`;
                      return (
                        <label
                          key={choice.value}
                          htmlFor={id}
                          className={cn(
                            "flex cursor-pointer items-start gap-2.5 rounded-xl border p-3",
                            field.value === choice.value ? "border-label" : "border-line",
                          )}
                        >
                          <RadioGroupItem id={id} value={choice.value} className="mt-0.5" />
                          <span className="flex min-w-0 flex-col">
                            <span className="text-sm/5 font-semibold text-label">
                              {choice.label}
                            </span>
                            <span className="text-sm/5 font-medium text-label-tertiary">
                              {choice.hint}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </RadioGroup>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {policy === "asks" ? (
            <div className="flex flex-col gap-1.5">
              <EditTextField
                control={form.control}
                name="agency_email"
                label="Agency email"
                placeholder="Where the signed report goes"
                required
                disabled={save.isPending}
              />
              <EditTextField
                control={form.control}
                name="agency_name"
                label="Agency name (optional)"
                placeholder={`e.g. ${stateName} DPS`}
                disabled={save.isPending}
              />
            </div>
          ) : null}
        </form>
      </Form>
    </FormModal>
  );
}
