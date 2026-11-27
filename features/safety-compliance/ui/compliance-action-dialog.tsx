"use client";

import { useMemo } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { AssigneeSelect } from "@/entities/member";
import type { ComplianceItemRead, ItemAction } from "@/shared/api/generated/models";
import { useUploadFiles } from "@/shared/hooks";
import { toIsoDate } from "@/shared/lib/format";
import {
  ChipsInput,
  EditDateField,
  EditSelectField,
  EditTextField,
  EditTextareaField,
  FormModal,
  UploadDropzone,
  showApiErrorToast,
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
import { Spinner } from "@/shared/ui/components/spinner";
import { IconArrowNarrowUpRight, IconShare01 } from "@/shared/ui/icons";

import { useRunComplianceAction } from "../hooks/use-compliance-mutations";
import { buildComplianceActionRequest } from "../lib/action-request";
import {
  COMPLIANCE_ACTION_FORM_DEFAULTS,
  OOS_REVIEW_FINDINGS,
  ROAD_TEST_OPERATIONS,
  TEXT_DRIVER_MAX,
  actionDateBounds,
  complianceActionForm,
  complianceActionFormSchema,
  type ComplianceActionField,
  type ComplianceActionFormValues,
} from "../model/action-form";

/** What a compliance document may be — a scan or a photo. */
const ACCEPT = "application/pdf,image/jpeg,image/png";
const MAX_SIZE = 20 * 1024 * 1024;

const LICENSE_CLASSES = [
  { value: "A", label: "Class A" },
  { value: "B", label: "Class B" },
  { value: "C", label: "Class C" },
];

const FIELD_LABEL: Record<ComplianceActionField, string> = {
  expires_on: "Expires on",
  issued_on: "Issued on",
  license_class: "License class",
  examined_on: "Examined on",
  examiner_name: "Medical examiner",
  registry_number: "National Registry number",
  inspected_on: "Inspected on",
  tested_on: "Tested on",
  employer_name: "Previous employer",
  result: "Result",
  examiner_user_uuid: "Examiner",
  examiner_title: "Examiner’s title",
  vehicle_type: "Vehicle type",
  trailer_types: "Trailer types",
  miles: "Miles driven",
  operations: "Operations covered",
  states: "States",
  queried_on: "Queried on",
  consent_on_file: "The driver’s consent for limited queries is on file",
  completed_on: "Return-to-duty completed on",
  booked_on: "Booked for",
  shop: "Shop",
  message: "Message (optional)",
  filed_on: "Filed on",
  confirmation: "Confirmation number",
  year: "Year",
  destination: "Destination",
  reason: "Reason",
  finding: "What happened",
  note: "Note",
};

const DATE_FIELDS = new Set<ComplianceActionField>([
  "expires_on",
  "issued_on",
  "examined_on",
  "inspected_on",
  "tested_on",
  "queried_on",
  "completed_on",
  "booked_on",
  "filed_on",
]);

const digitsOnly = (raw: string) => raw.replace(/\D/g, "");

const isStateCode = (text: string) => /^[A-Za-z]{2}$/.test(text.trim());

export interface ComplianceActionDialogProps {
  item: ComplianceItemRead;
  action: ItemAction;
  onClose: () => void;
  /** The action ran: the item the board shows next. */
  onNextItem: (next: ComplianceItemRead) => void;
}

/**
 * The small form an item's action needs before it runs (the mockup's one-click
 * buttons need inputs the backend requires — design gap 2): an upload's file
 * and dates, a send-back note, the road test, the MVR states, the
 * Clearinghouse stages, a booking, a text, a filing, a release to a shop. The
 * title is the action's own label; the toast is the server's `message`.
 * Mounted while open, so each opening starts from a fresh form. When the
 * item moves or resolves, its card — and this dialog — leave with it.
 */
export function ComplianceActionDialog({
  item,
  action,
  onClose,
  onNextItem,
}: ComplianceActionDialogProps) {
  const run = useRunComplianceAction(onNextItem);
  const today = toIsoDate(new Date());
  const form = complianceActionForm(action.key, action.kind, item.rule_key);
  const schema = useMemo(
    () => complianceActionFormSchema(form, action.key, today),
    [form, action.key, today],
  );

  const values = useForm<ComplianceActionFormValues>({
    resolver: zodResolver(schema) as unknown as Resolver<ComplianceActionFormValues>,
    defaultValues: COMPLIANCE_ACTION_FORM_DEFAULTS,
  });
  const files = useUploadFiles({ multiple: false, accept: ACCEPT, maxSize: MAX_SIZE });
  const pickedFile = files.getValidFiles()[0] ?? null;
  const isRequired = (field: ComplianceActionField) => form.required.includes(field);
  const pending = run.isPending;

  const onSubmit = values.handleSubmit((data) => {
    if (form.file && !pickedFile) return;
    run.mutate(
      {
        itemUuid: item.uuid,
        actionKey: action.key,
        request: buildComplianceActionRequest(action.key, form, data, pickedFile),
      },
      {
        // The toast and the next item are the hook's; this only closes.
        onSuccess: onClose,
        // 409 / 422 / 502 carry a sentence for the user — shown as sent.
        onError: (error) => showApiErrorToast(error, "Couldn't save that."),
      },
    );
  });

  const renderField = (field: ComplianceActionField) => {
    const label = FIELD_LABEL[field];
    if (DATE_FIELDS.has(field)) {
      const { min, max } = actionDateBounds(action.key, field, today);
      return (
        <EditDateField
          key={field}
          control={values.control}
          name={field}
          label={label}
          min={min}
          max={max}
          disabled={pending}
          required={isRequired(field)}
        />
      );
    }
    switch (field) {
      case "license_class":
        return (
          <EditSelectField
            key={field}
            control={values.control}
            name={field}
            label={label}
            options={LICENSE_CLASSES}
            disabled={pending}
          />
        );
      case "result":
        return (
          <EditSelectField
            key={field}
            control={values.control}
            name={field}
            label={label}
            options={form.results ?? []}
            disabled={pending}
            required={isRequired(field)}
          />
        );
      case "finding":
        return (
          <EditSelectField
            key={field}
            control={values.control}
            name={field}
            label={label}
            options={OOS_REVIEW_FINDINGS}
            disabled={pending}
            required={isRequired(field)}
          />
        );
      case "miles":
      case "year":
        return (
          <EditTextField
            key={field}
            control={values.control}
            name={field}
            label={label}
            inputMode="numeric"
            sanitize={digitsOnly}
            disabled={pending}
          />
        );
      case "note":
      case "message":
      case "reason":
        return (
          <EditTextareaField
            key={field}
            control={values.control}
            name={field}
            label={field === "note" && isRequired("note") ? "Note (required)" : label}
            disabled={pending}
          />
        );
      case "examiner_user_uuid":
        return (
          <FormField
            key={field}
            control={values.control}
            name="examiner_user_uuid"
            render={({ field: input }) => (
              <FormItem className="flex flex-col gap-1.5">
                <FormLabel className="text-[13px] text-label-secondary">{label}</FormLabel>
                <FormControl>
                  <AssigneeSelect
                    value={input.value || null}
                    onChange={(uuid) => input.onChange(uuid ?? "")}
                    placeholder="Pick who gave the test"
                    noneLabel="Nobody from the team"
                    staffOnly
                    disabled={pending}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        );
      case "operations":
        return (
          <FormField
            key={field}
            control={values.control}
            name="operations"
            render={({ field: input }) => (
              <FormItem className="flex flex-col gap-2">
                <FormLabel className="text-[13px] text-label-secondary">{label}</FormLabel>
                {ROAD_TEST_OPERATIONS.map((op) => (
                  <label key={op.value} className="flex items-start gap-2 text-sm text-label">
                    <Checkbox
                      className="mt-0.5"
                      checked={input.value.includes(op.value)}
                      disabled={pending}
                      onCheckedChange={(checked) =>
                        input.onChange(
                          checked
                            ? [...input.value, op.value]
                            : input.value.filter((value) => value !== op.value),
                        )
                      }
                    />
                    {op.label}
                  </label>
                ))}
              </FormItem>
            )}
          />
        );
      case "states":
        return (
          <FormField
            key={field}
            control={values.control}
            name="states"
            render={({ field: input }) => (
              <FormItem className="flex flex-col gap-1.5">
                <FormLabel className="text-[13px] text-label-secondary">
                  States that licensed the driver in the last year
                </FormLabel>
                <FormControl>
                  <ChipsInput
                    tags={input.value.map((text) => ({ id: text, text }))}
                    onChange={(tags) => input.onChange(tags.map((tag) => tag.text.toUpperCase()))}
                    placeholder="TX, then Enter"
                    validateTag={isStateCode}
                    addOnBlur
                    disabled={pending}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        );
      case "consent_on_file":
        return (
          <FormField
            key={field}
            control={values.control}
            name="consent_on_file"
            render={({ field: input }) => (
              <FormItem className="flex flex-col gap-1">
                <label className="flex min-h-10 items-center gap-2 text-sm text-label">
                  <Checkbox
                    checked={input.value}
                    disabled={pending}
                    onCheckedChange={(checked) => input.onChange(checked === true)}
                  />
                  {label}
                </label>
                <FormMessage />
              </FormItem>
            )}
          />
        );
      default:
        return (
          <EditTextField
            key={field}
            control={values.control}
            name={field}
            label={label}
            disabled={pending}
            required={isRequired(field)}
          />
        );
    }
  };

  return (
    <FormModal
      open
      onOpenChange={(next) => {
        if (!next && !pending) onClose();
      }}
      title={action.label}
      size={form.file ? "md" : "sm"}
      keepOnOutsidePress
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-9 min-w-20 rounded-xl border-line shadow-none"
            disabled={pending}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="button"
            className="h-9 min-w-20 gap-1.5 rounded-xl px-4 shadow-none"
            disabled={pending || (form.file && !pickedFile)}
            onClick={() => void onSubmit()}
          >
            {pending ? <Spinner className="size-4" /> : null}
            {form.submitLabel ?? "Save"}
          </Button>
        </>
      }
    >
      <Form {...values}>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void onSubmit();
          }}
          className="flex flex-col gap-2"
        >
          <p className="text-[13px] text-label-secondary">
            {item.title} · {item.subject.label}
          </p>
          {action.url ? (
            <a
              href={action.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-fit items-center gap-1 text-[13px] font-medium text-primary hover:underline"
            >
              {action.url.replace(/^https?:\/\//, "").replace(/\/$/, "")}
              <IconArrowNarrowUpRight className="size-3.5" aria-hidden />
            </a>
          ) : null}
          {form.file ? (
            <UploadDropzone
              files={files}
              title="Drag and drop the document here, or click to browse"
              caption="PDF, JPG or PNG"
              captionClassName="leading-5 text-label-tertiary"
              icon={<IconShare01 className="mb-2.5 size-8 text-label-secondary" aria-hidden />}
              zoneClassName="h-40 border-label-quaternary bg-surface-card"
              disabled={pending}
            />
          ) : null}
          {form.fields.map(renderField)}
          {action.key === "text_driver" ? (
            <p className="text-xs text-label-tertiary">
              Sent to the driver as a text message. Up to {TEXT_DRIVER_MAX} characters.
            </p>
          ) : null}
        </form>
      </Form>
    </FormModal>
  );
}
