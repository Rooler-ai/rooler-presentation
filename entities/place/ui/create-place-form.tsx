"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";

import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {} from "lucide-react";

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
import { sanitizeStateInput, sanitizeZipCodeInput } from "@/shared/lib/address-input";
import { cn } from "@/shared/lib/cn";
import { getErrorMessage } from "@/shared/lib/errors";
import { createPlaceFormSchema, type CreatePlaceFormValues } from "@/shared/schemas";

import { createPlaceFormValuesToRequest } from "@/entities/place";
import { useCreatePlaceMutation } from "@/entities/place";
import type { PlaceRead as Place } from "@/shared/api/generated/models";

const defaultValues: CreatePlaceFormValues = {
  name: "",
  street1: "",
  street2: "",
  city: "",
  state: "",
  postal_code: "",
  phone: "",
  email: "",
};

export interface CreatePlaceFormProps {
  onCancel: () => void;
  /** Runs after a successful create (e.g. close dialog, extend combobox, toast). */
  onCreated?: (place: Place) => void | Promise<void>;
  className?: string;
}

export function CreatePlaceForm({ onCancel, onCreated, className }: CreatePlaceFormProps) {
  const canCreatePlace = useCan(PERMISSIONS.PLACE_CREATE);
  const createPlaceMutation = useCreatePlaceMutation();

  const form = useForm<CreatePlaceFormValues>({
    resolver: zodResolver(createPlaceFormSchema) as unknown as Resolver<CreatePlaceFormValues>,
    defaultValues,
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const isPending = createPlaceMutation.isPending;

  const onSubmit = async (values: CreatePlaceFormValues) => {
    try {
      const place = await createPlaceMutation.mutateAsync(createPlaceFormValuesToRequest(values));
      await onCreated?.(place);
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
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
                  Place Name <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    id="name"
                    placeholder="Main Warehouse"
                    autoComplete="organization"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="street1"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Street Address <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    id="street1"
                    placeholder="123 Main Street"
                    autoComplete="street-address"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="street2"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Street Address 2</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    id="street2"
                    placeholder="Suite 100"
                    autoComplete="address-line2"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="grid grid-cols-3 gap-3">
            <FormField
              control={form.control}
              name="city"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    City <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      id="city"
                      placeholder="New York"
                      autoComplete="address-level2"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="state"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    State <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      id="state"
                      placeholder="NY"
                      autoComplete="address-level1"
                      onChange={(e) => field.onChange(sanitizeStateInput(e.target.value))}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="postal_code"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    ZIP Code <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      id="postal_code"
                      placeholder="10001"
                      autoComplete="postal-code"
                      inputMode="numeric"
                      onChange={(e) => field.onChange(sanitizeZipCodeInput(e.target.value))}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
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
                      placeholder="contact@place.com"
                      autoComplete="email"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </div>

        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onCancel} disabled={isPending}>
            Cancel
          </Button>
          {canCreatePlace ? (
            <Button type="submit" disabled={isPending} className="flex-1">
              {isPending ? (
                <>
                  <Spinner className="mr-2" />
                  Creating...
                </>
              ) : (
                "Create Place"
              )}
            </Button>
          ) : null}
        </div>
      </form>
    </Form>
  );
}
