"use client";

import { useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { sanitizeStateInput, sanitizeZipCodeInput } from "@/shared/lib/address-input";
import { cn } from "@/shared/lib/cn";
import { generatePassword } from "@/shared/lib";
import { copyToClipboardWithToast } from "@/shared/ui/copy-to-clipboard";
import {
  FloatingLabel,
  floatingFieldFloatedPadding,
  floatingFieldInputClassName,
  floatingFieldSelectClassName,
} from "@/shared/ui/floating-label-field";
import { IconCopy06, IconRefreshCw } from "@/shared/ui/icons";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Input } from "@/shared/ui/components/input";
import { PhoneField } from "@/shared/ui/components/phone-field";
import { Textarea } from "@/shared/ui/components/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { CompanyField } from "@/shared/ui";
import { VENDOR_TYPE_OPTIONS, PAYMENT_METHOD_OPTIONS } from "@/features/vendors";

import {
  vendorDetailsFormSchema,
  type VendorDetailsFormValues,
} from "../model/details-form-schema";

export const DETAILS_FORM_ID = "add-vendor-details";

export const detailsDefaults: VendorDetailsFormValues = {
  company_uuid: "",
  name: "",
  vendor_type: "",
  email: "",
  phone: "",
  address_line1: "",
  address_line2: "",
  city: "",
  state: "",
  postal_code: "",
  country: "",
  billing_same_as_address: true,
  billing_address_line1: "",
  billing_address_line2: "",
  billing_city: "",
  billing_state: "",
  billing_postal_code: "",
  billing_country: "",
  tax_id: "",
  payment_terms_days: "",
  payment_method: "",
  notes: "",
  create_login: false,
  first_name: "",
  last_name: "",
  password: "",
};

/** Square 50px affordances beside the password (regenerate, copy). */
const passwordButtonClass =
  "flex size-[50px] shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-label transition-colors hover:bg-surface-secondary disabled:pointer-events-none disabled:opacity-50";

const fieldClass = floatingFieldInputClassName;
const selectClass = floatingFieldSelectClassName;

export type DetailsStepProps = {
  /** Submitted values — the wizard turns these into the create request. */
  onSubmit: (values: VendorDetailsFormValues) => Promise<void> | void;
  /** Once the vendor exists the step is a read-only record of what was sent. */
  readOnly?: boolean;
  defaultValues?: VendorDetailsFormValues;
};

/**
 * "Details" — step 1 of the Add-vendor wizard. Every vendor field the old
 * drawer had, plus a Login section (Figma driver-wizard's Password section,
 * conditional here since not every vendor gets a login): checking "Create a
 * login for this vendor" reveals the company the login is granted access to
 * (hidden while the page is scoped to one company), First name / Last name /
 * Password, the same generate + copy affordance `PersonalDetailsStep` uses for
 * drivers.
 */
export function DetailsStep({
  onSubmit,
  readOnly = false,
  defaultValues = detailsDefaults,
}: DetailsStepProps) {
  const form = useForm<VendorDetailsFormValues>({
    resolver: zodResolver(vendorDetailsFormSchema) as unknown as Resolver<VendorDetailsFormValues>,
    defaultValues,
    // Password rules worth surfacing while still in the field, same reasoning
    // as the driver wizard.
    mode: "onTouched",
    reValidateMode: "onChange",
  });

  const vendorType = form.watch("vendor_type");
  const createLogin = form.watch("create_login");
  const billingSameAsAddress = form.watch("billing_same_as_address");
  const password = form.watch("password");

  // Mirrors the backend's own default when `create_login` is omitted — a
  // convenience, not the authority. The checkbox stays independently
  // toggleable: `vendor_type` is free text, so a typo must not silently
  // decide whether a login gets created.
  useEffect(() => {
    if (vendorType === "owner_operator") {
      form.setValue("create_login", true, { shouldValidate: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only react to vendor_type changing
  }, [vendorType]);

  const handleRegenerate = () => {
    form.setValue("password", generatePassword(), { shouldValidate: true, shouldDirty: true });
  };

  return (
    <Form {...form}>
      <form
        id={DETAILS_FORM_ID}
        onSubmit={form.handleSubmit(onSubmit)}
        className="mx-auto flex w-full max-w-[480px] flex-col gap-4"
      >
        <div className="flex flex-col gap-1.5">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem className="group relative">
                <FloatingLabel floated={Boolean(field.value)}>Vendor name</FloatingLabel>
                <FormControl>
                  <Input
                    {...field}
                    autoComplete="organization"
                    disabled={readOnly}
                    className={cn(fieldClass, field.value && floatingFieldFloatedPadding)}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="flex gap-1.5">
            <FormField
              control={form.control}
              name="vendor_type"
              render={({ field }) => (
                <FormItem className="group relative flex-1">
                  <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false}>
                    Type
                  </FloatingLabel>
                  <Select
                    value={field.value || ""}
                    onValueChange={field.onChange}
                    disabled={readOnly}
                  >
                    <FormControl>
                      <SelectTrigger
                        className={cn(selectClass, field.value && floatingFieldFloatedPadding)}
                      >
                        <SelectValue placeholder="" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {VENDOR_TYPE_OPTIONS.map((o) => (
                        <SelectItem key={o.value} value={o.value}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="payment_method"
              render={({ field }) => (
                <FormItem className="group relative flex-1">
                  <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false}>
                    Payment method
                  </FloatingLabel>
                  <Select
                    value={field.value || ""}
                    onValueChange={field.onChange}
                    disabled={readOnly}
                  >
                    <FormControl>
                      <SelectTrigger
                        className={cn(selectClass, field.value && floatingFieldFloatedPadding)}
                      >
                        <SelectValue placeholder="" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {PAYMENT_METHOD_OPTIONS.map((o) => (
                        <SelectItem key={o.value} value={o.value}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="flex gap-1.5">
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem className="group relative flex-1">
                  <FloatingLabel floated={Boolean(field.value)}>Email</FloatingLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="email"
                      autoComplete="email"
                      disabled={readOnly}
                      className={cn(fieldClass, field.value && floatingFieldFloatedPadding)}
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
                <FormItem className="group relative flex-1">
                  <FloatingLabel floated={Boolean(field.value)}>Phone</FloatingLabel>
                  <FormControl>
                    <PhoneField
                      {...field}
                      placeholder=""
                      disabled={readOnly}
                      className={cn(fieldClass, field.value && floatingFieldFloatedPadding)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
            name="address_line1"
            render={({ field }) => (
              <FormItem className="group relative">
                <FloatingLabel floated={Boolean(field.value)}>Address</FloatingLabel>
                <FormControl>
                  <Input
                    {...field}
                    autoComplete="address-line1"
                    disabled={readOnly}
                    className={cn(fieldClass, field.value && floatingFieldFloatedPadding)}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="flex gap-1.5">
            <FormField
              control={form.control}
              name="city"
              render={({ field }) => (
                <FormItem className="group relative flex-1">
                  <FloatingLabel floated={Boolean(field.value)}>City</FloatingLabel>
                  <FormControl>
                    <Input
                      {...field}
                      autoComplete="address-level2"
                      disabled={readOnly}
                      className={cn(fieldClass, field.value && floatingFieldFloatedPadding)}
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
                <FormItem className="group relative flex-1">
                  <FloatingLabel floated={Boolean(field.value)}>State</FloatingLabel>
                  <FormControl>
                    <Input
                      {...field}
                      onChange={(e) => field.onChange(sanitizeStateInput(e.target.value))}
                      autoComplete="address-level1"
                      disabled={readOnly}
                      className={cn(fieldClass, field.value && floatingFieldFloatedPadding)}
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
                <FormItem className="group relative flex-1">
                  <FloatingLabel floated={Boolean(field.value)}>Postal code</FloatingLabel>
                  <FormControl>
                    <Input
                      {...field}
                      onChange={(e) => field.onChange(sanitizeZipCodeInput(e.target.value))}
                      autoComplete="postal-code"
                      inputMode="numeric"
                      disabled={readOnly}
                      className={cn(fieldClass, field.value && floatingFieldFloatedPadding)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
            name="billing_same_as_address"
            render={({ field }) => (
              <FormItem className="flex flex-row items-center gap-2 space-y-0">
                <FormControl>
                  <Checkbox
                    checked={field.value}
                    onCheckedChange={(checked) => field.onChange(checked === true)}
                    disabled={readOnly}
                  />
                </FormControl>
                <span className="text-sm/5 font-medium text-label">
                  Billing address same as address
                </span>
              </FormItem>
            )}
          />

          {!billingSameAsAddress ? (
            <>
              <FormField
                control={form.control}
                name="billing_address_line1"
                render={({ field }) => (
                  <FormItem className="group relative">
                    <FloatingLabel floated={Boolean(field.value)}>Billing address</FloatingLabel>
                    <FormControl>
                      <Input
                        {...field}
                        autoComplete="billing address-line1"
                        disabled={readOnly}
                        className={cn(fieldClass, field.value && floatingFieldFloatedPadding)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex gap-1.5">
                <FormField
                  control={form.control}
                  name="billing_city"
                  render={({ field }) => (
                    <FormItem className="group relative flex-1">
                      <FloatingLabel floated={Boolean(field.value)}>Billing city</FloatingLabel>
                      <FormControl>
                        <Input
                          {...field}
                          autoComplete="billing address-level2"
                          disabled={readOnly}
                          className={cn(fieldClass, field.value && floatingFieldFloatedPadding)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="billing_state"
                  render={({ field }) => (
                    <FormItem className="group relative flex-1">
                      <FloatingLabel floated={Boolean(field.value)}>Billing state</FloatingLabel>
                      <FormControl>
                        <Input
                          {...field}
                          onChange={(e) => field.onChange(sanitizeStateInput(e.target.value))}
                          autoComplete="billing address-level1"
                          disabled={readOnly}
                          className={cn(fieldClass, field.value && floatingFieldFloatedPadding)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="billing_postal_code"
                  render={({ field }) => (
                    <FormItem className="group relative flex-1">
                      <FloatingLabel floated={Boolean(field.value)}>Billing postal</FloatingLabel>
                      <FormControl>
                        <Input
                          {...field}
                          onChange={(e) => field.onChange(sanitizeZipCodeInput(e.target.value))}
                          autoComplete="billing postal-code"
                          inputMode="numeric"
                          disabled={readOnly}
                          className={cn(fieldClass, field.value && floatingFieldFloatedPadding)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </>
          ) : null}

          <div className="flex gap-1.5">
            <FormField
              control={form.control}
              name="tax_id"
              render={({ field }) => (
                <FormItem className="group relative flex-1">
                  <FloatingLabel floated={Boolean(field.value)}>Tax ID (EIN / SSN)</FloatingLabel>
                  <FormControl>
                    <Input
                      {...field}
                      autoComplete="off"
                      disabled={readOnly}
                      className={cn(fieldClass, field.value && floatingFieldFloatedPadding)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="payment_terms_days"
              render={({ field }) => (
                <FormItem className="group relative flex-1">
                  <FloatingLabel floated={Boolean(field.value)}>Payment terms (days)</FloatingLabel>
                  <FormControl>
                    <Input
                      {...field}
                      inputMode="numeric"
                      disabled={readOnly}
                      className={cn(fieldClass, field.value && floatingFieldFloatedPadding)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
            name="notes"
            render={({ field }) => (
              <FormItem className="group relative">
                <FloatingLabel floated={Boolean(field.value)}>Notes</FloatingLabel>
                <FormControl>
                  <Textarea
                    {...field}
                    rows={3}
                    disabled={readOnly}
                    className={cn(fieldClass, "h-auto", field.value && floatingFieldFloatedPadding)}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <span className="text-base leading-5 font-semibold text-label">Login</span>
            <span className="h-px flex-1 bg-line" aria-hidden />
          </div>

          <FormField
            control={form.control}
            name="create_login"
            render={({ field }) => (
              <FormItem className="flex flex-row items-center gap-2 space-y-0">
                <FormControl>
                  <Checkbox
                    checked={field.value}
                    onCheckedChange={(checked) => field.onChange(checked === true)}
                    disabled={readOnly}
                  />
                </FormControl>
                <span className="text-sm/5 font-medium text-label">
                  Create a login for this vendor
                </span>
              </FormItem>
            )}
          />

          {createLogin ? (
            <>
              {/* The one company the new login may act in — a vendor itself is
                  org-owned, so the field exists only for the login. */}
              <CompanyField variant="floating" label="Company for the login" disabled={readOnly} />

              <div className="flex gap-1.5">
                <FormField
                  control={form.control}
                  name="first_name"
                  render={({ field }) => (
                    <FormItem className="group relative flex-1">
                      <FloatingLabel floated={Boolean(field.value)}>First name</FloatingLabel>
                      <FormControl>
                        <Input
                          {...field}
                          autoComplete="given-name"
                          disabled={readOnly}
                          className={cn(fieldClass, field.value && floatingFieldFloatedPadding)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="last_name"
                  render={({ field }) => (
                    <FormItem className="group relative flex-1">
                      <FloatingLabel floated={Boolean(field.value)}>Last name</FloatingLabel>
                      <FormControl>
                        <Input
                          {...field}
                          autoComplete="family-name"
                          disabled={readOnly}
                          className={cn(fieldClass, field.value && floatingFieldFloatedPadding)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="flex items-start gap-1.5">
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem className="group relative flex-1">
                      <FloatingLabel floated={Boolean(field.value)}>Password</FloatingLabel>
                      <FormControl>
                        {/* Plain text, not masked: the operator provisions the
                            account and reads the password back to the vendor. */}
                        <Input
                          {...field}
                          value={field.value ?? ""}
                          type="text"
                          autoComplete="new-password"
                          disabled={readOnly}
                          className={cn(fieldClass, field.value && floatingFieldFloatedPadding)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <button
                  type="button"
                  onClick={handleRegenerate}
                  disabled={readOnly}
                  aria-label="Generate a password"
                  className={passwordButtonClass}
                >
                  <IconRefreshCw className="size-5" />
                </button>
                <button
                  type="button"
                  onClick={() => void copyToClipboardWithToast(password ?? "", "Password")}
                  disabled={!password}
                  aria-label="Copy the password"
                  className={passwordButtonClass}
                >
                  <IconCopy06 className="size-5" />
                </button>
              </div>
            </>
          ) : null}
        </div>
      </form>
    </Form>
  );
}
