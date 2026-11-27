"use client";

import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { BrokerRead as Broker } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { EditPhoneField, EditTextField, showApiErrorToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";
import { createBrokerFormSchema, type CreateBrokerFormValues } from "@/shared/schemas";

import { useCreateBrokerMutation } from "../../../hooks/use-broker-mutations";
import { createBrokerFormValuesToRequest } from "../lib/create-broker-form-mapper";

export interface CreateBrokerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Optional hook after create (e.g. invalidate parent, toast). */
  onBrokerCreated?: (broker: Broker) => void | Promise<void>;
}

const defaultValues: CreateBrokerFormValues = {
  name: "",
  email: "",
  phone: "",
  mc_number: "",
};

/**
 * "Create new broker" modal (Figma 3853:77727): the 440px design-refresh
 * dialog frame — 54px header with a text "Close", stacked float-label fields,
 * a Cancel / Create footer. Replaces the former side drawer. Same schema,
 * mapper and mutation as `CreateBrokerForm`, which the Telegram create-load
 * dialog still embeds.
 */
export function CreateBrokerModal({ open, onOpenChange, onBrokerCreated }: CreateBrokerModalProps) {
  const canCreateBroker = useCan(PERMISSIONS.BROKER_CREATE);
  const createBrokerMutation = useCreateBrokerMutation();

  const form = useForm<CreateBrokerFormValues>({
    resolver: zodResolver(createBrokerFormSchema) as unknown as Resolver<CreateBrokerFormValues>,
    defaultValues,
    mode: "onSubmit",
    reValidateMode: "onChange",
  });
  const isPending = createBrokerMutation.isPending;

  const close = () => onOpenChange(false);

  const handleOpenChange = (next: boolean) => {
    if (!next && isPending) return;
    onOpenChange(next);
    if (!next) form.reset(defaultValues);
  };

  const onSubmit = async (values: CreateBrokerFormValues) => {
    try {
      const broker = await createBrokerMutation.mutateAsync(
        createBrokerFormValuesToRequest(values),
      );
      await onBrokerCreated?.(broker);
      handleOpenChange(false);
    } catch (error: unknown) {
      showApiErrorToast(error, "Could not create the broker.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="w-[440px] max-w-[calc(100vw-2rem)] gap-0 overflow-hidden rounded-3xl border-line p-0"
      >
        <div className="flex h-[54px] shrink-0 items-center justify-between border-b border-line px-4">
          <DialogTitle className="text-xl/8 font-medium text-label">Create new broker</DialogTitle>
          <DialogDescription className="sr-only">
            Add a new broker. Broker name is required.
          </DialogDescription>
          <button
            type="button"
            onClick={close}
            disabled={isPending}
            className="cursor-pointer text-base font-medium text-status-red hover:opacity-80 disabled:opacity-50"
          >
            Close
          </button>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col">
            <div className="flex flex-col gap-2 border-b border-line p-4">
              <EditTextField control={form.control} name="name" label="Broker name" required />
              <EditTextField control={form.control} name="email" label="Email" />
              <EditPhoneField control={form.control} name="phone" label="Phone number" />
              <EditTextField control={form.control} name="mc_number" label="MC number" />
            </div>

            <div className="flex items-center justify-end gap-2 p-4">
              <Button
                type="button"
                variant="outline"
                onClick={close}
                disabled={isPending}
                className="h-9 w-[100px] rounded-xl border-line shadow-none"
              >
                Cancel
              </Button>
              {canCreateBroker ? (
                <Button
                  type="submit"
                  disabled={isPending}
                  className="h-9 w-[100px] rounded-xl shadow-none"
                >
                  {isPending ? <Spinner /> : "Create"}
                </Button>
              ) : null}
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
