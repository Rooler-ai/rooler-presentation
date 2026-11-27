"use client";

import { useForm, type Resolver, type UseFormSetError } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { companyUuidSchema, useSingleCompanyId } from "@/shared/tenancy";
import { CompanyField, VehicleImageField } from "@/shared/ui";
import { US_STATE_OPTIONS } from "@/shared/lib/us-state-options";
import {
  FloatingLabel,
  floatingFieldFloatedPadding,
  floatingFieldInputClassName,
  floatingFieldSelectClassName,
} from "@/shared/ui/floating-label-field";
import { Input } from "@/shared/ui/components/input";
import { Textarea } from "@/shared/ui/components/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { TRUCK_STATUS_CONFIG } from "@/features/trucks";
import { createTruckFormSchema, type CreateTruckFormValues } from "@/shared/schemas";

export const TRUCK_DETAILS_FORM_ID = "add-truck-details";

/**
 * The shared create schema plus the company the truck is assigned to on
 * creation (ADR 0007): `""` = the unassigned pool when several companies are
 * selected; hidden and preset to the one company otherwise.
 */
const truckDetailsSchema = createTruckFormSchema.extend({
  company_uuid: companyUuidSchema(false),
});

export type TruckDetailsFormValues = CreateTruckFormValues & { company_uuid: string };

export const truckDetailsDefaults: TruckDetailsFormValues = {
  company_uuid: "",
  truck_number: "",
  make: "",
  model: "",
  year: "",
  vin: "",
  plate_number: "",
  state: "",
  color: "",
  meta: "",
  status: "available",
};

/** The float-label field on the card's grey needs an explicit white fill. */
const fieldClass = floatingFieldInputClassName;
const selectClass = floatingFieldSelectClassName;

/** Notes — the same field, grown to the 110px box Figma draws for it. */
const notesClass =
  "h-[110px] min-h-0 resize-none rounded-[14px] border-line bg-surface px-3 pt-[22px] pb-2 text-sm font-medium text-label shadow-none";

/**
 * Marks a field the form requires. Figma draws no asterisk — it also draws no
 * required fields — so this follows the convention the rest of the app's forms
 * use rather than leaving the rule to be discovered on submit.
 */
const RequiredMark = () => <span className="text-destructive">*</span>;

export type TruckDetailsStepProps = {
  /**
   * Submitted values — the wizard turns these into the create request.
   * `setError` lets it land a backend refusal on the field that caused it.
   */
  onSubmit: (
    values: TruckDetailsFormValues,
    helpers: { setError: UseFormSetError<TruckDetailsFormValues> },
  ) => Promise<void> | void;
  /** Once the truck exists the step is a read-only record of what was sent. */
  readOnly?: boolean;
  defaultValues?: TruckDetailsFormValues;
  /** The photo picked so far; the wizard uploads it once the truck exists. */
  image: File | null;
  onImageChange: (file: File) => void;
};

/**
 * Truck details — step 1 of the Add-truck wizard (Figma 1686:121777).
 *
 * The photo is not part of the form: `TruckCreate` carries no image, so it is
 * held alongside the values and uploaded by the wizard against the created
 * truck's uuid.
 */
export function TruckDetailsStep({
  onSubmit,
  readOnly = false,
  defaultValues = truckDetailsDefaults,
  image,
  onImageChange,
}: TruckDetailsStepProps) {
  const form = useForm<TruckDetailsFormValues>({
    resolver: zodResolver(truckDetailsSchema) as unknown as Resolver<TruckDetailsFormValues>,
    defaultValues,
    mode: "onTouched",
    reValidateMode: "onChange",
  });
  // Assigning the new truck to a company is its own permission (`truck:assign`);
  // without it the field hides (team rule: hide, never disable) and the create
  // lands where the backend defaults it — the pool under several companies.
  const canAssign = useCan(PERMISSIONS.TRUCK_ASSIGN);
  const single = useSingleCompanyId();

  return (
    <Form {...form}>
      <form
        id={TRUCK_DETAILS_FORM_ID}
        onSubmit={form.handleSubmit((values) => onSubmit(values, { setError: form.setError }))}
        className="mx-auto flex w-full max-w-[480px] flex-col gap-1.5"
      >
        <VehicleImageField
          file={image}
          label="Truck image"
          alt="Truck photo"
          onChange={onImageChange}
          disabled={readOnly}
        />

        {canAssign ? (
          <CompanyField
            label="Assign to company"
            allowNone
            noneLabel="Unassigned pool"
            variant="floating"
            disabled={readOnly}
          />
        ) : single === null ? (
          <p className="px-1 text-sm/5 font-medium text-label-tertiary">
            The truck goes to the unassigned pool — assigning it to a company needs the truck:assign
            permission.
          </p>
        ) : null}

        <FormField
          control={form.control}
          name="truck_number"
          render={({ field }) => (
            <FormItem className="group relative">
              <FloatingLabel floated={Boolean(field.value)}>
                Truck number <RequiredMark />
              </FloatingLabel>
              <FormControl>
                <Input
                  {...field}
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
            name="make"
            render={({ field }) => (
              <FormItem className="group relative flex-1">
                <FloatingLabel floated={Boolean(field.value)}>Make</FloatingLabel>
                <FormControl>
                  <Input
                    {...field}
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
            name="model"
            render={({ field }) => (
              <FormItem className="group relative flex-1">
                <FloatingLabel floated={Boolean(field.value)}>Model</FloatingLabel>
                <FormControl>
                  <Input
                    {...field}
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
            name="year"
            render={({ field }) => (
              <FormItem className="group relative flex-1">
                <FloatingLabel floated={Boolean(field.value)}>Year</FloatingLabel>
                <FormControl>
                  {/* Kept a string through the form — the mapper parses it, so a
                      half-typed year doesn't become NaN mid-keystroke. */}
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
          <FormField
            control={form.control}
            name="status"
            render={({ field }) => (
              <FormItem className="group relative flex-1">
                <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false}>
                  Status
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
                    {TRUCK_STATUS_CONFIG.map((status) => (
                      <SelectItem key={status.apiValue} value={status.apiValue}>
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

        <FormField
          control={form.control}
          name="vin"
          render={({ field }) => (
            <FormItem className="group relative">
              <FloatingLabel floated={Boolean(field.value)}>VIN</FloatingLabel>
              <FormControl>
                <Input
                  {...field}
                  autoCapitalize="characters"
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
            name="plate_number"
            render={({ field }) => (
              <FormItem className="group relative flex-1">
                <FloatingLabel floated={Boolean(field.value)}>Plate number</FloatingLabel>
                <FormControl>
                  <Input
                    {...field}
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
                <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false}>
                  Plate state
                </FloatingLabel>
                {/* A picker, not free text: the backend takes only a valid
                    2-letter code and 422s on anything else. */}
                <Select value={field.value} onValueChange={field.onChange} disabled={readOnly}>
                  <FormControl>
                    <SelectTrigger
                      className={cn(selectClass, field.value && floatingFieldFloatedPadding)}
                    >
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {US_STATE_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="color"
          render={({ field }) => (
            <FormItem className="group relative">
              <FloatingLabel floated={Boolean(field.value)}>Color</FloatingLabel>
              <FormControl>
                <Input
                  {...field}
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
          name="meta"
          render={({ field }) => (
            <FormItem className="group relative">
              <FloatingLabel floated={Boolean(field.value)}>Notes</FloatingLabel>
              <FormControl>
                <Textarea {...field} disabled={readOnly} className={notesClass} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </form>
    </Form>
  );
}
