"use client";

import { sanitizeStateInput, sanitizeZipCodeInput } from "@/shared/lib/address-input";

import type { UseFormReturn } from "react-hook-form";

import type { DriverRead } from "@/shared/api/generated/models";
import { MIN_DATE_OF_BIRTH, type EditDriverPersonalFormValues } from "@/shared/schemas";
import {
  EditDateField,
  EditFieldRow,
  EditPhoneField,
  EditSelectField,
  EditTextField,
  OutlineStatusBadge,
} from "@/shared/ui";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import RatingComponent from "@/shared/ui/rating";

import {
  EMPLOYMENT_STATUS_OPTIONS,
  GENDER_OPTIONS,
  MARITAL_STATUS_OPTIONS,
  YES_NO_OPTIONS,
} from "../../../lib/driver-detail-view";
import { isPoolAsset } from "@/shared/lib";
import { toIsoDate } from "@/shared/lib/format";

/**
 * Sidebar "Personal Details" form of the edit mode (Figma 1660:118678) — the
 * form-mode counterpart of DriverPersonalDetailsCard. Employment status stays a
 * read-only badge (derived from the active contract); email is absent because
 * `DriverUpdate` doesn't accept it.
 */
export function DriverPersonalEditPanel({
  driver,
  form,
}: {
  driver: DriverRead;
  form: UseFormReturn<EditDriverPersonalFormValues>;
}) {
  const employment = EMPLOYMENT_STATUS_OPTIONS.find(
    (option) => option.value === driver.employment_status,
  );

  return (
    <section className="flex min-h-full flex-col gap-3 bg-surface px-4 pt-3 pb-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-lg/6 font-semibold text-label">Personal Details</h3>
        {employment ? (
          <OutlineStatusBadge label={employment.label} className={employment.color} />
        ) : null}
      </div>
      <div className="h-px bg-line" />

      <Form {...form}>
        <div className="flex flex-col gap-1.5">
          <EditTextField control={form.control} name="first_name" label="First name" />
          <EditTextField control={form.control} name="last_name" label="Last name" />
          <EditFieldRow>
            <EditDateField
              control={form.control}
              name="date_of_birth"
              label="Birth date"
              min={MIN_DATE_OF_BIRTH}
              max={toIsoDate(new Date())}
            />
            <EditSelectField
              control={form.control}
              name="gender"
              label="Gender"
              options={GENDER_OPTIONS}
            />
          </EditFieldRow>
          <EditFieldRow>
            <EditSelectField
              control={form.control}
              name="marital_status"
              label="Marital status"
              options={MARITAL_STATUS_OPTIONS}
            />
            {/* "Local driver" is a term of the open employment (ADR 0007): a
                pool driver has none, and a PATCH of it is a 409 — so the field
                goes with the employer. */}
            {isPoolAsset(driver) ? null : (
              <EditSelectField
                control={form.control}
                name="local_driver"
                label="Local driver"
                options={YES_NO_OPTIONS}
              />
            )}
          </EditFieldRow>
          <EditPhoneField control={form.control} name="phone" label="Phone" />
          <EditPhoneField control={form.control} name="secondary_phone" label="Secondary phone" />
          <EditTextField control={form.control} name="home_address_line1" label="Address line 1" />
          <EditTextField control={form.control} name="home_address_line2" label="Address line 2" />
          <EditFieldRow>
            <EditTextField control={form.control} name="home_city" label="City" />
            <EditTextField
              control={form.control}
              name="home_state"
              label="State"
              sanitize={sanitizeStateInput}
            />
          </EditFieldRow>
          <EditTextField
            control={form.control}
            name="home_postal_code"
            label="Zip code"
            inputMode="numeric"
            sanitize={sanitizeZipCodeInput}
          />
          <FormField
            control={form.control}
            name="rating"
            render={({ field }) => (
              <FormItem className="flex items-center gap-4 space-y-0 pt-1">
                <span className="text-sm/5 font-medium text-label-secondary">Rating :</span>
                <FormControl>
                  <RatingComponent value={field.value} onChange={field.onChange} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      </Form>
    </section>
  );
}
