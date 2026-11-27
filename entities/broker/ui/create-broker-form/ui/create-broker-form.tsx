"use client";

import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { showApiErrorToast } from "@/shared/ui";

import { Button } from "@/shared/ui/components/button";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Input } from "@/shared/ui/components/input";
import { PhoneField } from "@/shared/ui/components/phone-field";
import { Spinner } from "@/shared/ui/components/spinner";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { cn } from "@/shared/lib/cn";
import { createBrokerFormSchema, type CreateBrokerFormValues } from "@/shared/schemas";

import { createBrokerFormValuesToRequest } from "../lib/create-broker-form-mapper";
import { useCreateBrokerMutation } from "@/entities/broker";
import { setDuplicateBrokerError } from "../../../lib/duplicate-broker-error";
import type { BrokerRead as Broker } from "@/shared/api/generated/models";

const defaultValues: CreateBrokerFormValues = {
  name: "",
  email: "",
  phone: "",
  mc_number: "",
};

export interface CreateBrokerFormProps {
  onCancel: () => void;
  /** Called after the broker is created (e.g. select new broker in parent, toast, close dialog). */
  onCreated?: (broker: Broker) => void | Promise<void>;
  className?: string;
}

export function CreateBrokerForm({ onCancel, onCreated, className }: CreateBrokerFormProps) {
  const canCreateBroker = useCan(PERMISSIONS.BROKER_CREATE);
  const createBrokerMutation = useCreateBrokerMutation();

  const form = useForm<CreateBrokerFormValues>({
    resolver: zodResolver(createBrokerFormSchema) as unknown as Resolver<CreateBrokerFormValues>,
    defaultValues,
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const isPending = createBrokerMutation.isPending;

  const onSubmit = async (values: CreateBrokerFormValues) => {
    try {
      const broker = await createBrokerMutation.mutateAsync(
        createBrokerFormValuesToRequest(values),
      );
      await onCreated?.(broker);
    } catch (error: unknown) {
      // A duplicate name / MC number (409) belongs under its field; anything
      // else is toasted with the backend's sentence.
      if (!setDuplicateBrokerError(error, form.setError)) {
        showApiErrorToast(error, "Could not create the broker.");
      }
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className={cn("flex flex-col gap-6", className)}>
        <div className="space-y-4">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Broker Name <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    id="name"
                    placeholder="ABC Freight Logistics"
                    autoComplete="organization"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="grid grid-cols-2 gap-3">
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      id="email"
                      type="email"
                      placeholder="contact@broker.com"
                      autoComplete="email"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Phone</FormLabel>
                  <FormControl>
                    <PhoneField {...field} id="phone" placeholder="555-123-4567" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
            name="mc_number"
            render={({ field }) => (
              <FormItem>
                <FormLabel>MC Number</FormLabel>
                <FormControl>
                  <Input {...field} id="mc_number" placeholder="MC123456" autoComplete="off" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onCancel} disabled={isPending}>
            Cancel
          </Button>
          {canCreateBroker ? (
            <Button type="submit" disabled={isPending} className="flex-1">
              {isPending ? (
                <>
                  <Spinner />
                  Creating...
                </>
              ) : (
                "Create Broker"
              )}
            </Button>
          ) : null}
        </div>
      </form>
    </Form>
  );
}
