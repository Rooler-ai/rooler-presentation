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
import { TRAILER_STATUS_CONFIG } from "@/features/trailers";
import { createTrailerFormSchema, type CreateTrailerFormValues } from "@/shared/schemas";

export const TRAILER_DETAILS_FORM_ID = "add-trailer-details";

/**
 * The shared create schema plus the company the trailer is assigned to on
 * creation (ADR 0007): `""` = the unassigned pool when several companies are
 * selected; hidden and preset to the one company otherwise.
 */
const trailerDetailsSchema = createTrailerFormSchema.extend({
  company_uuid: companyUuidSchema(false),
});

export type TrailerDetailsFormValues = CreateTrailerFormValues & { company_uuid: string };

export const trailerDetailsDefaults: TrailerDetailsFormValues = {
  company_uuid: "",
  trailer_number: "",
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
 * use rather than leaving the rule to be discovered on submit. The rules
 * themselves live in `createTrailerFormSchema`.
 */
const RequiredMark = () => <span className="text-destructive">*</span>;

export type TrailerDetailsStepProps = {
  /**
   * Submitted values — the wizard turns these into the create request.
   * `setError` lets it land a backend refusal on the field that caused it.
   */
  onSubmit: (
    values: TrailerDetailsFormValues,
    helpers: { setError: UseFormSetError<TrailerDetailsFormValues> },
  ) => Promise<void> | void;
  /** Once the trailer exists the step is a read-only record of what was sent. */
  readOnly?: boolean;
  defaultValues?: TrailerDetailsFormValues;
  /** The photo picked so far; the wizard uploads it once the trailer exists. */
  image: File | null;
  onImageChange: (file: File) => void;
};

/**
 * Trailer details — step 1 of the Add-trailer wizard (Figma 2033:163358, filled
 * photo well at 2033:163499).
 *
 * The photo is not part of the form: `TrailerCreate` carries no image, so it is
 * held alongside the values and uploaded by the wizard against the created
 * trailer's uuid via `POST /trailers/{uuid}/image`.
 */
export function TrailerDetailsStep({
  onSubmit,
  readOnly = false,
  defaultValues = trailerDetailsDefaults,
  image,
  onImageChange,
}: TrailerDetailsStepProps) {
  const form = useForm<TrailerDetailsFormValues>({
    resolver: zodResolver(trailerDetailsSchema) as unknown as Resolver<TrailerDetailsFormValues>,
    defaultValues,
    mode: "onTouched",
    reValidateMode: "onChange",
  });
  // Assigning the new trailer to a company is its own permission
  // (`trailer:assign`); without it the field hides (team rule: hide, never
  // disable) and the create lands where the backend defaults it — the pool
  // under several companies.
  const canAssign = useCan(PERMISSIONS.TRAILER_ASSIGN);
  const single = useSingleCompanyId();

  return (
    <Form {...form}>
      <form
        id={TRAILER_DETAILS_FORM_ID}
        onSubmit={form.handleSubmit((values) => onSubmit(values, { setError: form.setError }))}
        className="mx-auto flex w-full max-w-[480px] flex-col gap-1.5"
      >
        <VehicleImageField
          file={image}
          label="Trailer image"
          alt="Trailer photo"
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
            The trailer goes to the unassigned pool — assigning it to a company needs the
            trailer:assign permission.
          </p>
        ) : null}

        <FormField
          control={form.control}
          name="trailer_number"
          render={({ field }) => (
            <FormItem className="group relative">
              <FloatingLabel floated={Boolean(field.value)}>
                Trailer number <RequiredMark />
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
                    {TRAILER_STATUS_CONFIG.map((status) => (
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
