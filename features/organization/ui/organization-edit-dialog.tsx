"use client";

import { useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import {
  FloatingLabel,
  floatingFieldInputClassName,
  showApiErrorToast,
  showSuccessToast,
  FormModal,
} from "@/shared/ui";

import type { OrganizationSummaryRead } from "../api/organization-api";
import { useUpdateOrganizationMutation } from "../hooks/use-organization-mutations";
import {
  organizationEditSchema,
  organizationFormValuesToUpdate,
  organizationToFormValues,
  type OrganizationEditValues,
} from "../model/organization-forms";

export type OrganizationEditDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organization: OrganizationSummaryRead;
};

/**
 * "Edit Organization" (Figma 3693:67525; the frame's plural title was a copy
 * slip). Clearing works by submitting an emptied field — the mapper sends
 * `""`, this endpoint's blank-out convention.
 */
export const OrganizationEditDialog = ({
  open,
  onOpenChange,
  organization,
}: OrganizationEditDialogProps) => {
  const mutation = useUpdateOrganizationMutation();
  const form = useForm<OrganizationEditValues>({
    resolver: zodResolver(organizationEditSchema) as unknown as Resolver<OrganizationEditValues>,
    defaultValues: organizationToFormValues(organization),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  useEffect(() => {
    if (open) form.reset(organizationToFormValues(organization));
  }, [open, organization, form]);

  const onSubmit = async (values: OrganizationEditValues) => {
    try {
      await mutation.mutateAsync(organizationFormValuesToUpdate(values));
      showSuccessToast("Organization updated.");
      onOpenChange(false);
    } catch (error) {
      showApiErrorToast(error, "Could not update the organization");
    }
  };

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title="Edit Organization"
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
            form="organization-edit-form"
            className="h-9 rounded-[10px]"
            disabled={mutation.isPending}
          >
            {mutation.isPending ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" /> Saving…
              </>
            ) : (
              "Save"
            )}
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form
          id="organization-edit-form"
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-2"
        >
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem className="group relative">
                <FloatingLabel floated={Boolean(field.value)}>Email</FloatingLabel>
                <FormControl>
                  <Input
                    {...field}
                    type="email"
                    autoComplete="email"
                    className={floatingFieldInputClassName}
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
              <FormItem className="group relative">
                <FloatingLabel floated={Boolean(field.value)}>Phone number</FloatingLabel>
                <FormControl>
                  <Input
                    {...field}
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    className={floatingFieldInputClassName}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="address"
            render={({ field }) => (
              <FormItem className="group relative">
                <FloatingLabel floated={Boolean(field.value)}>Location</FloatingLabel>
                <FormControl>
                  <Input
                    {...field}
                    autoComplete="street-address"
                    className={floatingFieldInputClassName}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </form>
      </Form>
    </FormModal>
  );
};
