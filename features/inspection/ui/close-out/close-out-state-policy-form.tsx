"use client";

import { useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { stateReturnPolicyFormSchema, type StateReturnPolicyFormValues } from "@/shared/schemas";
import { EditTextField, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { RadioGroup, RadioGroupItem } from "@/shared/ui/components/radio-group";
import { Spinner } from "@/shared/ui/components/spinner";
import { cn } from "@/shared/lib/cn";

import { useSaveReturnPolicyMutation } from "../../hooks";

/**
 * "Does {State} want the signed report back?" — answered once per state for
 * the company (`PUT /safety/settings/report-return-policies/{code}`): "asks"
 * takes the agency's email (and an optional name) the report is sent to;
 * "doesn't ask" keeps the signed copy on file. Saving re-applies the answer to
 * the state's signed reports not sent yet, so this close-out moves on by itself.
 */
export function CloseOutStatePolicyForm({
  stateCode,
  stateName,
  suggestedEmail,
}: {
  stateCode: string;
  stateName: string;
  suggestedEmail: string;
}) {
  const save = useSaveReturnPolicyMutation();
  const form = useForm<StateReturnPolicyFormValues>({
    resolver: zodResolver(
      stateReturnPolicyFormSchema,
    ) as unknown as Resolver<StateReturnPolicyFormValues>,
    defaultValues: { policy: "", agency_email: suggestedEmail, agency_name: "" },
  });
  const policy = useWatch({ control: form.control, name: "policy" });
  const idPrefix = `state-policy-${stateCode}`;

  const onSubmit = (values: StateReturnPolicyFormValues) => {
    if (values.policy === "") return;
    const asks = values.policy === "asks";
    save.mutate(
      {
        stateCode,
        body: {
          policy: values.policy,
          agency_email: asks ? values.agency_email : null,
          agency_name: asks && values.agency_name ? values.agency_name : null,
        },
      },
      {
        onSuccess: () =>
          showSuccessToast(
            asks
              ? `Saved: ${stateName} asks for signed reports back. Send this one below.`
              : `Saved: ${stateName} doesn't ask. Signed reports stay on file.`,
          ),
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
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-2" noValidate>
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
                  aria-label={`Does ${stateName} want the signed report back?`}
                  className="grid grid-cols-1 gap-1.5 sm:grid-cols-2"
                >
                  {choices.map((choice) => {
                    const id = `${idPrefix}-${choice.value}`;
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
                          <span className="text-sm/5 font-semibold text-label">{choice.label}</span>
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

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm/5 font-medium text-label-tertiary">
            Saved for every future {stateName} inspection, not just this one.
          </p>
          <Button
            type="submit"
            className="h-9 shrink-0 self-end rounded-[10px] sm:self-auto"
            disabled={save.isPending}
          >
            {save.isPending ? <Spinner className="size-4" /> : null}
            Save answer
          </Button>
        </div>
      </form>
    </Form>
  );
}
