"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { AssigneeSelect } from "@/entities/member";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { companyUuidSchema, useSingleCompanyId, withCompanyUuid } from "@/shared/tenancy";
import {
  CompanyField,
  FloatingLabel,
  floatingFieldFloatedPadding,
  floatingFieldInputClassName,
  floatingFieldSelectClassName,
  setCompanyChoiceError,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import { Textarea } from "@/shared/ui/components/textarea";
import { cn } from "@/shared/lib/cn";
import { DateField } from "@/shared/ui/date-field";

import { useCreateEdiSetupRequestMutation } from "../../hooks/use-edi-setup-request-mutations";
import { EdiSetupInfoPanel } from "./edi-setup-info-panel";

const emailField = z
  .union([z.literal(""), z.string().trim().email("Enter a valid email")])
  .optional();

/**
 * Every document type Rooler trades. The form no longer asks which ones the
 * partner wants (the design dropped that control, and in practice a broker asks
 * for all four), but the API still takes the list — so it goes out complete
 * rather than empty.
 */
const DOCUMENT_TYPES = ["204", "990", "214", "210"];

const formSchema = z.object({
  // The request opens onboarding for ONE company's EDI account; under several
  // selected companies the form asks which (hidden and preset under one).
  company_uuid: companyUuidSchema(true),
  partner_name: z.string().trim().min(1, "Enter the partner's company name"),
  partner_mc_number: z.string().trim().optional(),
  partner_contact_name: z.string().trim().optional(),
  partner_contact_email: emailField,
  partner_contact_phone: z.string().trim().optional(),
  partner_website: z.string().trim().optional(),
  contact_name: z.string().trim().optional(),
  contact_email: emailField,
  contact_phone: z.string().trim().optional(),
  requester_scac: z.string().trim().optional(),
  assignee_uuid: z.string().optional(),
  estimated_monthly_loads: z.string().trim().optional(),
  target_go_live_date: z.string().optional(),
  notes: z.string().trim().optional(),
  accept_terms: z.boolean().refine((v) => v, "Accept the terms to submit the request"),
});

type FormValues = z.infer<typeof formSchema>;

const emptyToUndefined = (value: string | undefined): string | undefined =>
  value && value.trim() !== "" ? value.trim() : undefined;

/** One 50px float-label frame — the design's every field is this shape. */
function Field({
  children,
  label,
  filled,
  className,
}: {
  children: ReactNode;
  label: string;
  filled: boolean;
  className?: string;
}) {
  return (
    <FormItem className={cn("group relative min-w-0", className)}>
      <FloatingLabel floated={filled}>{label}</FloatingLabel>
      <FormControl>{children}</FormControl>
      <FormMessage />
    </FormItem>
  );
}

/** Two fields on one row, on `minmax(0,1fr)` tracks so neither can outgrow its half. */
const Row = ({ children }: { children: ReactNode }) => (
  <div className="grid grid-cols-2 gap-1.5">{children}</div>
);

export interface EdiSetupRequestFormProps {
  /** Fires after a successful submit — e.g. close the dialog hosting this form. */
  onSubmitted?: () => void;
  /** Renders the design's Cancel button beside Send request. Omit outside a dialog. */
  onCancel?: () => void;
  /** Hide the heading when the form is already inside a dialog with its own title. */
  showHeading?: boolean;
}

/**
 * Standing up a trading relationship is days-to-weeks of coordinated work, not
 * a connect button — so this asks, it doesn't provision anything (Figma
 * 3457:45538). What the company is agreeing to sits beside the fields rather
 * than behind a link, because the cost lines are part of the ask.
 *
 * Two contact blocks on purpose: the person clicking Send is rarely the person
 * who spends three weeks on guideline calls.
 */
export function EdiSetupRequestForm({
  onSubmitted,
  onCancel,
  showHeading = true,
}: EdiSetupRequestFormProps) {
  const createMutation = useCreateEdiSetupRequestMutation();
  const canCreate = useCan(PERMISSIONS.EDI_SETUP_REQUEST_CREATE);
  const singleCompanyId = useSingleCompanyId();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      company_uuid: "",
      partner_name: "",
      partner_mc_number: "",
      partner_contact_name: "",
      partner_contact_email: "",
      partner_contact_phone: "",
      partner_website: "",
      contact_name: "",
      contact_email: "",
      contact_phone: "",
      requester_scac: "",
      assignee_uuid: "",
      estimated_monthly_loads: "",
      target_go_live_date: "",
      notes: "",
      accept_terms: false,
    },
  });

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      const body = {
        partner_name: values.partner_name.trim(),
        partner_mc_number: emptyToUndefined(values.partner_mc_number),
        partner_contact_name: emptyToUndefined(values.partner_contact_name),
        partner_contact_email: emptyToUndefined(values.partner_contact_email),
        partner_contact_phone: emptyToUndefined(values.partner_contact_phone),
        partner_website: emptyToUndefined(values.partner_website),
        contact_name: emptyToUndefined(values.contact_name),
        contact_email: emptyToUndefined(values.contact_email),
        contact_phone: emptyToUndefined(values.contact_phone),
        requester_scac: emptyToUndefined(values.requester_scac),
        assignee_uuid: emptyToUndefined(values.assignee_uuid),
        document_types: DOCUMENT_TYPES,
        estimated_monthly_loads: values.estimated_monthly_loads
          ? Number(values.estimated_monthly_loads)
          : undefined,
        target_go_live_date: emptyToUndefined(values.target_go_live_date),
        notes: emptyToUndefined(values.notes),
        accept_terms: values.accept_terms,
      };
      await createMutation.mutateAsync(withCompanyUuid(body, values.company_uuid, singleCompanyId));
      showSuccessToast("Setup request sent");
      onSubmitted?.();
    } catch (error: unknown) {
      if (!setCompanyChoiceError(error, form.setError)) showApiErrorToast(error);
    }
  });

  /** A plain text field, wired to the form. */
  const textField = (
    name: keyof FormValues,
    label: string,
    props: React.ComponentProps<typeof Input> = {},
  ) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <Field label={label} filled={Boolean(field.value)}>
          <Input
            {...field}
            value={typeof field.value === "string" ? field.value : ""}
            id={field.name}
            className={floatingFieldInputClassName}
            {...props}
          />
        </Field>
      )}
    />
  );

  return (
    <Form {...form}>
      <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
        {showHeading ? (
          <div className="px-4 pt-4 text-center">
            <h1 className="text-xl font-medium text-label">Set up EDI with a partner</h1>
            <p className="mt-1 text-sm text-label-secondary">
              A shipper or broker trading relationship takes days to weeks of coordinated setup
              against Orderful — ask here and Rooler staff take it from there.
            </p>
          </div>
        ) : null}

        {/* Figma 3457:45542 — terms beside the fields, two equal 418px halves.
            A container query, not a viewport one: what decides whether both fit
            is the modal's width, and the modal is not the window. */}
        <div className="@container min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-3">
          <div className="grid gap-3 @3xl:grid-cols-2">
            <EdiSetupInfoPanel />

            <div className="flex flex-col gap-2">
              <CompanyField variant="floating" />
              {textField("partner_name", "Partner company name")}
              <Row>
                {textField("partner_mc_number", "Partner MC number")}
                {textField("partner_website", "Partner website")}
              </Row>
              <Row>
                {textField("partner_contact_name", "Partner contact name")}
                {textField("partner_contact_email", "Partner contact email", { type: "email" })}
              </Row>
              {textField("partner_contact_phone", "Partner contact phone")}

              <Row>
                {textField("contact_name", "Name")}
                {textField("contact_email", "Email", { type: "email" })}
              </Row>
              <Row>
                {textField("contact_phone", "Phone")}
                {textField("requester_scac", "Our SCAC")}
              </Row>

              {/* Who owns this onboarding on our side — the same picker the work
                  order form uses, over the same company members. */}
              <FormField
                control={form.control}
                name="assignee_uuid"
                render={({ field }) => (
                  <FormItem className="group relative min-w-0">
                    <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false}>
                      Assignee
                    </FloatingLabel>
                    <FormControl>
                      <AssigneeSelect
                        value={field.value || null}
                        onChange={(uuid) => field.onChange(uuid ?? "")}
                        placeholder=""
                        allowNone
                        className={cn(
                          floatingFieldSelectClassName,
                          field.value && floatingFieldFloatedPadding,
                        )}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Row>
                {textField("estimated_monthly_loads", "Estimated monthly loads", {
                  type: "number",
                  min: 0,
                })}
                <FormField
                  control={form.control}
                  name="target_go_live_date"
                  render={({ field }) => (
                    <Field label="Target go-live date" filled={Boolean(field.value)}>
                      <DateField
                        id={field.name}
                        value={field.value ?? ""}
                        onChange={field.onChange}
                        placeholder=""
                        /* Trailing, like the selects' chevron: the leading edge
                           belongs to the float label, which the default `start`
                           glyph sits on top of. */
                        iconPosition="end"
                        className={cn(
                          floatingFieldSelectClassName,
                          field.value && floatingFieldFloatedPadding,
                        )}
                      />
                    </Field>
                  )}
                />
              </Row>

              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <Field label="Notes" filled={Boolean(field.value)}>
                    <Textarea
                      {...field}
                      id={field.name}
                      className="min-h-[110px] rounded-[14px] border-line bg-surface px-3 pt-[22px] pb-2 text-sm font-medium text-label shadow-none"
                    />
                  </Field>
                )}
              />
            </div>
          </div>
        </div>

        {/* Figma 3457:46061 — the confirmation spans both halves, on the card ground. */}
        <div className="shrink-0 px-4 pb-4">
          <FormField
            control={form.control}
            name="accept_terms"
            render={({ field }) => (
              <FormItem className="flex flex-row items-start gap-3 space-y-0 rounded-[14px] border border-line bg-surface-card p-3">
                <FormControl>
                  <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                </FormControl>
                <div className="min-w-0">
                  <FormLabel className="text-sm/5 font-medium text-label">
                    I confirm this request on behalf of the company; onboarding does not start
                    without this.
                  </FormLabel>
                  <FormMessage />
                </div>
              </FormItem>
            )}
          />
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-line p-4">
          {onCancel ? (
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              className="h-9 w-[110px] cursor-pointer rounded-xl border-line shadow-none"
            >
              Cancel
            </Button>
          ) : null}
          {canCreate ? (
            <Button
              type="submit"
              disabled={createMutation.isPending}
              className="h-9 w-[110px] cursor-pointer rounded-xl shadow-none"
            >
              {createMutation.isPending ? "Sending…" : "Send request"}
            </Button>
          ) : null}
        </div>
      </form>
    </Form>
  );
}
