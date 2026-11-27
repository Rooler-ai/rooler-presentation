"use client";

import { useState } from "react";
import { APIProvider } from "@vis.gl/react-google-maps";
import type { UseFormReturn } from "react-hook-form";

import type { EditWorkOrderLocationFormValues } from "@/shared/schemas";
import { env } from "@/shared/config/env";
import { EditCardShell, FloatingLabel, PlacesAutocomplete } from "@/shared/ui";
import { floatingFieldInputClassName } from "@/shared/ui/floating-label-field";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { IconMarkerPin01 } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

/**
 * The shop pin as an address search — picking a place sets the geocoded
 * lat/lng pair on the form (the API rejects half a coordinate). This is the
 * shop's own address, not where the issue is (that's `location`, an
 * unrelated free-text field on the General form) — the two used to
 * cross-populate when they lived on the same form, which no longer makes
 * sense now that they're explicitly different things.
 */
function ShopAddressField({ form }: { form: UseFormReturn<EditWorkOrderLocationFormValues> }) {
  // Selected-place label survives only this mount — a pin from a prior
  // session has no stored text to show, so the field reads blank (not raw
  // coordinates) until the operator searches again.
  const [label, setLabel] = useState("");

  return (
    <FormField
      control={form.control}
      name="latitude"
      render={({ field }) => {
        const longitude = form.getValues("longitude");
        const hasPin = Boolean(field.value) && Boolean(longitude);
        return (
          <FormItem className="group relative min-w-0 flex-1">
            {/* A typed search: the label lifts on focus so the query never
                runs under it (the no-float-on-focus mode is for selects). */}
            <FloatingLabel floated={hasPin || Boolean(label)}>Shop address</FloatingLabel>
            <FormControl>
              <APIProvider apiKey={env.googleMapsApiKey ?? ""}>
                <PlacesAutocomplete
                  value={label}
                  placeholder="Search address…"
                  className={cn(
                    floatingFieldInputClassName,
                    // Resting, the label is the hint: the placeholder shows only
                    // once the label has floated (focus, or a pin with no text).
                    "placeholder:text-transparent group-focus-within:placeholder:text-label-tertiary",
                    (hasPin || label) && "placeholder:text-label-tertiary",
                  )}
                  onSelect={(place) => {
                    setLabel(place.label);
                    field.onChange(String(place.lat));
                    form.setValue("longitude", String(place.lng), { shouldDirty: true });
                  }}
                  onClear={() => {
                    setLabel("");
                    field.onChange("");
                    form.setValue("longitude", "", { shouldDirty: true });
                  }}
                />
              </APIProvider>
            </FormControl>
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
}

/**
 * "Shop address" edit-mode card of the work order detail page — replaces the
 * view-mode map card while editing (the truck page's pattern: read-only
 * display cards hide, their edit-form counterparts take the slot). Only the
 * shop pin lives here now; the issue's own location edits on the General
 * card. Same `EditCardShell` chrome as the other edit cards.
 */
export function WorkOrderLocationEditCard({
  form,
}: {
  form: UseFormReturn<EditWorkOrderLocationFormValues>;
}) {
  return (
    <EditCardShell
      icon={IconMarkerPin01}
      title="Shop address"
      hint="Search an address to set the shop pin on the map."
    >
      <Form {...form}>
        <ShopAddressField form={form} />
      </Form>
    </EditCardShell>
  );
}
