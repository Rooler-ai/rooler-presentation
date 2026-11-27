"use client";

import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { stateReturnSendFormSchema, type StateReturnSendFormValues } from "@/shared/schemas";
import { EditTextField, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconSend01 } from "@/shared/ui/icons";

import { useReturnToStateMutation } from "../../hooks";

/**
 * "Send the signed report to {State}" — by email only, the PDF attached. The
 * address comes prefilled (the report's, then the agency's saved for the
 * state) and can be changed for this send. A failed send marks nothing sent.
 */
export function CloseOutStateSendForm({
  inspectionUuid,
  stateName,
  defaultTo,
}: {
  inspectionUuid: string;
  stateName: string;
  defaultTo: string;
}) {
  const send = useReturnToStateMutation(inspectionUuid);
  const form = useForm<StateReturnSendFormValues>({
    resolver: zodResolver(
      stateReturnSendFormSchema,
    ) as unknown as Resolver<StateReturnSendFormValues>,
    defaultValues: { to: defaultTo },
  });

  const onSubmit = (values: StateReturnSendFormValues) => {
    send.mutate(
      { channel: "email", to: values.to },
      {
        onSuccess: () => showSuccessToast(`Signed report sent to ${stateName} (${values.to}).`),
        onError: (error) => showApiErrorToast(error, "Couldn't send the report."),
      },
    );
  };

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-2 sm:flex-row sm:items-start"
        noValidate
      >
        <EditTextField
          control={form.control}
          name="to"
          label="To"
          placeholder="The agency's email address"
          required
          disabled={send.isPending}
        />
        <Button
          type="submit"
          className="h-9 shrink-0 self-end rounded-[10px] sm:mt-[7px] sm:self-start"
          disabled={send.isPending}
        >
          {send.isPending ? (
            <Spinner className="size-4" />
          ) : (
            <IconSend01 className="size-4" aria-hidden="true" />
          )}
          Send by email
        </Button>
      </form>
    </Form>
  );
}
