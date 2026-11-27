"use client";

import { sanitizeStateInput } from "@/shared/lib/address-input";

import { useForm, type Resolver, type UseFormSetError } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { cn } from "@/shared/lib/cn";
import { generatePassword } from "@/shared/lib";
import { toIsoDate } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { companyUuidSchema, useSingleCompanyId } from "@/shared/tenancy";
import { CompanyField } from "@/shared/ui";
import { copyToClipboardWithToast } from "@/shared/ui/copy-to-clipboard";
import {
  FloatingLabel,
  floatingFieldFloatedPadding,
  floatingFieldInputClassName,
  floatingFieldSelectClassName,
} from "@/shared/ui/floating-label-field";
import { DateField } from "@/shared/ui/date-field";
import { IconCopy06, IconRefreshCw } from "@/shared/ui/icons";
import { Input } from "@/shared/ui/components/input";
import { PhoneField } from "@/shared/ui/components/phone-field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { DRIVER_STATUS_CONFIG } from "@/features/drivers";
import {
  createDriverFormSchema,
  MIN_DATE_OF_BIRTH,
  type CreateDriverFormValues,
} from "@/shared/schemas";

export const PERSONAL_DETAILS_FORM_ID = "add-driver-personal-details";

/**
 * The shared create schema plus the company the driver is hired into (ADR
 * 0007): `""` = the organization's unassigned pool when several companies are
 * selected; hidden and preset to the one company otherwise.
 */
const personalDetailsSchema = createDriverFormSchema.extend({
  company_uuid: companyUuidSchema(false),
});

export type PersonalDetailsFormValues = CreateDriverFormValues & { company_uuid: string };

export const personalDetailsDefaults: PersonalDetailsFormValues = {
  company_uuid: "",
  first_name: "",
  last_name: "",
  date_of_birth: "",
  email: "",
  phone: "",
  secondary_phone: "",
  home_address_line1: "",
  home_address_line2: "",
  home_city: "",
  home_state: "",
  driver_status: "ready",
  password: "",
};

/**
 * Marks a field the form requires. Figma draws no asterisk — it also draws no
 * required fields — so this follows the convention the rest of the app's forms
 * use rather than leaving the rule to be discovered on submit.
 */
const RequiredMark = () => <span className="text-destructive">*</span>;

/** Square 50px affordances beside the password (regenerate, copy). */
const passwordButtonClass =
  "flex size-[50px] shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-label transition-colors hover:bg-surface-secondary disabled:pointer-events-none disabled:opacity-50";

/** The float-label field on the card's grey needs an explicit white fill. */
const fieldClass = floatingFieldInputClassName;
const selectClass = floatingFieldSelectClassName;

/** Bounds of the birth-date calendar; the upper one is computed once per load. */

export type PersonalDetailsStepProps = {
  /**
   * Submitted values — the wizard turns these into the create request.
   * `setError` lets it land a backend refusal on the field that caused it.
   */
  onSubmit: (
    values: PersonalDetailsFormValues,
    helpers: { setError: UseFormSetError<PersonalDetailsFormValues> },
  ) => Promise<void> | void;
  /** Once the driver exists the step is a read-only record of what was sent. */
  readOnly?: boolean;
  defaultValues?: PersonalDetailsFormValues;
};

export function PersonalDetailsStep({
  onSubmit,
  readOnly = false,
  defaultValues = personalDetailsDefaults,
}: PersonalDetailsStepProps) {
  const form = useForm<PersonalDetailsFormValues>({
    resolver: zodResolver(personalDetailsSchema) as unknown as Resolver<PersonalDetailsFormValues>,
    defaultValues,
    // `onTouched`, not `onSubmit`: the password rules (10+ chars, a digit, both
    // cases) are worth surfacing while the operator is still in the field —
    // waiting for Next means learning them one rejected submit at a time.
    // Nothing complains before the field has been visited.
    mode: "onTouched",
    reValidateMode: "onChange",
  });

  const password = form.watch("password");
  // Hiring into a company is its own permission (`driver:assign`); without it
  // the field hides (team rule: hide, never disable) and the create lands where
  // the backend defaults it — the pool under several companies.
  const canAssign = useCan(PERMISSIONS.DRIVER_ASSIGN);
  const single = useSingleCompanyId();

  const handleRegenerate = () => {
    form.setValue("password", generatePassword(), { shouldValidate: true, shouldDirty: true });
  };

  return (
    <Form {...form}>
      <form
        id={PERSONAL_DETAILS_FORM_ID}
        onSubmit={form.handleSubmit((values) => onSubmit(values, { setError: form.setError }))}
        className="mx-auto flex w-full max-w-[480px] flex-col gap-4"
      >
        <div className="flex flex-col gap-1.5">
          {canAssign ? (
            <CompanyField
              label="Hire into company"
              allowNone
              noneLabel="Unassigned pool"
              variant="floating"
              disabled={readOnly}
            />
          ) : single === null ? (
            <p className="px-1 text-sm/5 font-medium text-label-tertiary">
              The driver goes to the unassigned pool — hiring into a company needs the driver:assign
              permission.
            </p>
          ) : null}

          <FormField
            control={form.control}
            name="first_name"
            render={({ field }) => (
              <FormItem className="group relative">
                <FloatingLabel floated={Boolean(field.value)}>
                  First name <RequiredMark />
                </FloatingLabel>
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
              <FormItem className="group relative">
                <FloatingLabel floated={Boolean(field.value)}>
                  Last name <RequiredMark />
                </FloatingLabel>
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

          <FormField
            control={form.control}
            name="date_of_birth"
            render={({ field }) => (
              <FormItem className="group relative">
                <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false}>
                  Birth date
                </FloatingLabel>
                <FormControl>
                  <DateField
                    value={field.value}
                    onChange={field.onChange}
                    // Nobody was born tomorrow — the calendar greys the future
                    // out rather than letting the backend reject it. The lower
                    // bound is what stocks the year dropdown: without it the
                    // list starts at 2000.
                    min={MIN_DATE_OF_BIRTH}
                    max={toIsoDate(new Date())}
                    disabled={readOnly}
                    placeholder=""
                    iconPosition="end"
                    className={cn(selectClass, field.value && floatingFieldFloatedPadding)}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem className="group relative">
                <FloatingLabel floated={Boolean(field.value)}>
                  Email <RequiredMark />
                </FloatingLabel>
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
              <FormItem className="group relative">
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

          <FormField
            control={form.control}
            name="secondary_phone"
            render={({ field }) => (
              <FormItem className="group relative">
                <FloatingLabel floated={Boolean(field.value)}>Secondary phone</FloatingLabel>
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

          <div className="flex gap-1.5">
            <FormField
              control={form.control}
              name="home_address_line1"
              render={({ field }) => (
                <FormItem className="group relative flex-1">
                  <FloatingLabel floated={Boolean(field.value)}>Address Line 1</FloatingLabel>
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
            <FormField
              control={form.control}
              name="home_address_line2"
              render={({ field }) => (
                <FormItem className="group relative flex-1">
                  <FloatingLabel floated={Boolean(field.value)}>Address Line 2</FloatingLabel>
                  <FormControl>
                    <Input
                      {...field}
                      autoComplete="address-line2"
                      disabled={readOnly}
                      className={cn(fieldClass, field.value && floatingFieldFloatedPadding)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="flex gap-1.5">
            <FormField
              control={form.control}
              name="home_city"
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
              name="home_state"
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
          </div>

          {/* Employment status has no field here on purpose: the backend
              derives it from the active contract and accepts it on neither
              create nor update. */}
          <div className="flex gap-1.5">
            <FormField
              control={form.control}
              name="driver_status"
              render={({ field }) => (
                <FormItem className="group relative flex-1">
                  <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false}>
                    Driver status
                  </FloatingLabel>
                  <Select value={field.value} onValueChange={field.onChange} disabled={readOnly}>
                    <FormControl>
                      <SelectTrigger
                        className={cn(selectClass, field.value && floatingFieldFloatedPadding)}
                      >
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {DRIVER_STATUS_CONFIG.map((status) => (
                        <SelectItem key={status.value} value={status.value}>
                          {status.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <span className="text-base leading-5 font-semibold text-label">Password</span>
            <span className="h-px flex-1 bg-line" aria-hidden />
          </div>

          <div className="flex items-start gap-1.5">
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem className="group relative flex-1">
                  <FloatingLabel floated={Boolean(field.value)}>Password</FloatingLabel>
                  <FormControl>
                    {/* Plain text, not masked: the operator provisions the account
                        and reads the password back to the driver. */}
                    <Input
                      {...field}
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
              onClick={() => void copyToClipboardWithToast(password, "Password")}
              disabled={!password}
              aria-label="Copy the password"
              className={passwordButtonClass}
            >
              <IconCopy06 className="size-5" />
            </button>
          </div>
        </div>
      </form>
    </Form>
  );
}
