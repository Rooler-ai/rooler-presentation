"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useForm, type Control, type FieldPath, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { toIsoDate } from "@/shared/lib/format";
import { useUploadFiles } from "@/shared/hooks";
import {
  DateField,
  EditDateField,
  EditFieldRow,
  EditSelectField,
  EditTextareaField,
  EditTextField,
  FormModal,
  showApiErrorToast,
  showSuccessToast,
  UploadDropzone,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconPlus, IconShare01, IconTrash01 } from "@/shared/ui/icons";

import { useRecordScreeningResultMutation } from "../../../../../hooks/use-candidate-screening-mutations";
import type { ScreeningCheck } from "../../../../../lib/screening-board";
import {
  CLEARINGHOUSE_RESULT_OPTIONS,
  emptyRow,
  LICENSE_STATUS_OPTIONS,
  RESULT_FORM_DEFAULTS,
  resultFormSpec,
  screeningResultFormSchema,
  toRecordResultRequest,
  type ResultFormValues,
  type ResultList,
  type ResultRow,
} from "../../../../../lib/screening-result-form";

const ACCEPT = "application/pdf,image/jpeg,image/png";
const MAX_SIZE = 20 * 1024 * 1024;

/** The license number's last 4 — letters or digits, as states print them. */
const lastFour = (raw: string) =>
  raw
    .replace(/[^a-z0-9]/gi, "")
    .toUpperCase()
    .slice(0, 4);

/** A labelled checkbox bound to a boolean form field, its schema message below. */
const CheckboxField = ({
  control,
  name,
  disabled,
  children,
}: {
  control: Control<ResultFormValues>;
  name: "someone_else" | "attest_consent";
  disabled?: boolean;
  children: ReactNode;
}) => (
  <FormField
    control={control}
    name={name}
    render={({ field }) => (
      <FormItem className="gap-1">
        <label className="flex items-start gap-2 text-sm/5 font-medium text-label">
          <FormControl>
            <Checkbox
              className="mt-0.5"
              checked={field.value}
              onCheckedChange={(checked) => field.onChange(checked === true)}
              disabled={disabled}
            />
          </FormControl>
          <span>{children}</span>
        </label>
        <FormMessage />
      </FormItem>
    )}
  />
);

/** One repeated list (violations, crashes, findings): a row of inputs per entry, Add and remove. */
const RowsEditor = ({
  list,
  rows,
  disabled,
  onChange,
}: {
  list: ResultList;
  rows: ResultRow[];
  disabled?: boolean;
  onChange: (rows: ResultRow[]) => void;
}) => {
  const update = (index: number, key: string, value: string | boolean) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, [key]: value } : row)));

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm/5 font-medium text-label">{list.label}</p>
      {rows.map((row, index) => (
        <div
          key={index}
          className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-2"
        >
          {list.fields.map((field) => {
            const value = row[field.key];
            const label = `${list.label} ${index + 1}: ${field.label}`;
            switch (field.kind) {
              case "date":
                return (
                  <DateField
                    key={field.key}
                    value={typeof value === "string" ? value : ""}
                    onChange={(next) => update(index, field.key, next)}
                    placeholder={field.label}
                    disabled={disabled}
                    className="w-40"
                  />
                );
              case "checkbox":
                return (
                  <label
                    key={field.key}
                    className="flex items-center gap-1.5 text-sm/5 font-medium text-label-secondary"
                  >
                    <Checkbox
                      checked={value === true}
                      onCheckedChange={(checked) => update(index, field.key, checked === true)}
                      disabled={disabled}
                    />
                    {field.label}
                  </label>
                );
              default:
                return (
                  <Input
                    key={field.key}
                    aria-label={label}
                    type={field.kind === "number" ? "number" : "text"}
                    min={field.kind === "number" ? 0 : undefined}
                    value={typeof value === "string" ? value : ""}
                    onChange={(event) => update(index, field.key, event.target.value)}
                    placeholder={field.label}
                    disabled={disabled}
                    className={field.kind === "number" ? "w-28" : "min-w-40 flex-1"}
                  />
                );
            }
          })}
          <button
            type="button"
            aria-label={`Remove ${list.label.toLowerCase()} ${index + 1}`}
            onClick={() => onChange(rows.filter((_, i) => i !== index))}
            disabled={disabled}
            className="ml-auto flex rounded-sm text-label-tertiary hover:text-label"
          >
            <IconTrash01 className="size-4" aria-hidden="true" />
          </button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        className="h-8 gap-1.5 self-start rounded-xl px-3"
        disabled={disabled}
        onClick={() => onChange([...rows, emptyRow(list)])}
      >
        <IconPlus className="size-4" aria-hidden="true" />
        {list.addLabel}
      </Button>
    </div>
  );
};

/**
 * "Record result" — the only way a screening result gets in while no vendor
 * is connected (docs/guides/hr/06-screening-checks.md): the report file, the
 * result fields of the check's type, who the report names, a note and the
 * consent attestation (always for PSP). Recording again on a reviewed check
 * starts a new check; the old one goes to its history. Not in the designs —
 * a plain form until it is drawn. The report and the result go in one
 * request on Save, and the review runs in it, so it can take a few seconds.
 */
export const RecordResultDialog = ({
  open,
  onOpenChange,
  candidateUuid,
  check,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  candidateUuid: string;
  check: ScreeningCheck;
}) => {
  const spec = resultFormSpec(check.check_type);
  const isPsp = check.check_type === "psp";
  const today = toIsoDate(new Date());
  const record = useRecordScreeningResultMutation(candidateUuid);
  const files = useUploadFiles({ multiple: false, accept: ACCEPT, maxSize: MAX_SIZE });
  const pickedFile = files.getValidFiles()[0] ?? null;
  const [fileMissing, setFileMissing] = useState(false);

  const form = useForm<ResultFormValues>({
    resolver: zodResolver(
      screeningResultFormSchema(check.check_type, today),
    ) as unknown as Resolver<ResultFormValues>,
    defaultValues: RESULT_FORM_DEFAULTS,
  });

  // A fresh form each time the dialog opens.
  const { clearFiles } = files.actions;
  useEffect(() => {
    if (!open) return;
    form.reset(RESULT_FORM_DEFAULTS);
    clearFiles();
    setFileMissing(false);
  }, [open, form, clearFiles]);

  const pending = record.isPending;

  const onSubmit = form.handleSubmit((values) => {
    if (!pickedFile) return setFileMissing(true);
    record.mutate(
      {
        checkType: check.check_type,
        file: pickedFile,
        request: { ...toRecordResultRequest(check.check_type, values), check_uuid: check.uuid },
      },
      {
        onSuccess: (answer) => {
          onOpenChange(false);
          showSuccessToast(`Result recorded. ${answer.check.status_label}.`);
        },
        onError: (error) => showApiErrorToast(error, "Could not record the result."),
      },
    );
  });

  const rowsName = (list: ResultList) => `rows.${list.key}` as FieldPath<ResultFormValues>;

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title={`Record result · ${check.label}`}
      size="md"
      keepOnOutsidePress
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-9 min-w-20 rounded-xl border-line shadow-none"
            disabled={pending}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            className="h-9 min-w-20 gap-1.5 rounded-xl px-4 shadow-none"
            disabled={pending}
            onClick={() => void onSubmit()}
          >
            {pending ? <Spinner className="size-4" /> : null}
            {pending ? "Reviewing…" : "Save"}
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void onSubmit();
          }}
          className="flex flex-col gap-4"
        >
          <div className="flex flex-col gap-1.5">
            <UploadDropzone
              files={files}
              title="Drag and drop the report here, or click to browse"
              caption="PDF, JPG or PNG"
              captionClassName="leading-5 text-label-tertiary"
              icon={
                <IconShare01 className="mb-2.5 size-8 text-label-secondary" aria-hidden="true" />
              }
              zoneClassName="h-45 border-label-quaternary bg-surface-card"
              disabled={pending}
            />
            {fileMissing && !pickedFile ? (
              <p className="text-sm/5 font-medium text-accent-red">Attach the report file.</p>
            ) : null}
          </div>

          {spec.scalars.length > 0 ? (
            <div className="flex flex-col gap-2">
              {spec.scalars.includes("report_date") ? (
                <EditFieldRow>
                  <EditDateField
                    control={form.control}
                    name="report_date"
                    label="Report date"
                    max={today}
                    disabled={pending}
                    required
                  />
                  {spec.scalars.includes("license_status") ? (
                    <EditSelectField
                      control={form.control}
                      name="license_status"
                      label="License status"
                      options={LICENSE_STATUS_OPTIONS}
                      disabled={pending}
                    />
                  ) : null}
                </EditFieldRow>
              ) : null}
              {spec.scalars.includes("states") ? (
                <EditTextField
                  control={form.control}
                  name="states"
                  label="States"
                  placeholder="TX, OK"
                  disabled={pending}
                />
              ) : null}
              {spec.scalars.includes("clearinghouse") ? (
                <EditFieldRow>
                  <EditSelectField
                    control={form.control}
                    name="clearinghouse_result"
                    label="Query result"
                    options={CLEARINGHOUSE_RESULT_OPTIONS}
                    disabled={pending}
                    required
                  />
                  <EditDateField
                    control={form.control}
                    name="queried_at"
                    label="Query date"
                    max={today}
                    disabled={pending}
                    required
                  />
                </EditFieldRow>
              ) : null}
            </div>
          ) : null}

          {spec.lists.map((list) => (
            <FormField
              key={list.key}
              control={form.control}
              name={rowsName(list)}
              render={({ field }) => (
                <FormItem className="gap-1">
                  <RowsEditor
                    list={list}
                    rows={(field.value as ResultRow[] | undefined) ?? []}
                    disabled={pending}
                    onChange={field.onChange}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
          ))}

          <div className="flex flex-col gap-2">
            <p className="text-sm/5 font-medium text-label">On the report (optional)</p>
            <EditTextField
              control={form.control}
              name="name_on_report"
              label="Name"
              disabled={pending}
            />
            <EditFieldRow>
              <EditDateField
                control={form.control}
                name="dob_on_report"
                label="Date of birth"
                max={today}
                disabled={pending}
              />
              <EditTextField
                control={form.control}
                name="license_last4_on_report"
                label="License last 4"
                sanitize={lastFour}
                disabled={pending}
              />
            </EditFieldRow>
            <CheckboxField control={form.control} name="someone_else" disabled={pending}>
              The report is about someone else
            </CheckboxField>
          </div>

          <EditTextareaField
            control={form.control}
            name="note"
            label="Note (optional)"
            placeholder="Where the report came from, anything the reviewer should know"
            className="h-20"
            disabled={pending}
          />

          <CheckboxField control={form.control} name="attest_consent" disabled={pending}>
            I have the driver&apos;s signed authorization for this check on file
            {isPsp ? " (required for PSP)" : ""}
          </CheckboxField>
        </form>
      </Form>
    </FormModal>
  );
};
