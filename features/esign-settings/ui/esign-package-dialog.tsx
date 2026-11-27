"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useFieldArray, useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { ESIGN_TONE_CLASS } from "@/entities/esign";
import type { EsignFormRead, EsignTemplateRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { getErrorMessage } from "@/shared/lib/errors";
import {
  EditFieldRow,
  EditSelectField,
  EditTextField,
  FormModal,
  GridRowIconButton,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Form, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconAlertTriangle, IconChevronDown, IconTrash01 } from "@/shared/ui/icons";

import { useSaveEsignPackageMutation } from "../hooks/use-esign-settings";
import {
  ESIGN_BLANKS_WARNING,
  ESIGN_PACKAGE_KIND_OPTIONS,
  ESIGN_POSITION_TYPE_OPTIONS,
  ESIGN_SEND_ON_OPTIONS,
  SEND_WITH_PACKAGE,
  esignFormSourceMeta,
  esignPositionTypeLabel,
} from "../model/labels";
import {
  esignPackageFormSchema,
  formUnpickableReason,
  packageFormDefaults,
  packageFormToBuild,
  packageHasBlanks,
  type EsignPackageFormValues,
} from "../model/package-form";
import { EsignServerError } from "./esign-server-error";

const FORM_ID = "esign-package-form";

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex min-w-0 flex-col gap-0.5">
        <h3 className="text-sm font-semibold text-label">{title}</h3>
        {hint ? <p className="text-[13px] text-label-secondary">{hint}</p> : null}
      </div>
      {children}
    </section>
  );
}

/** The package still has `[[bracketed]]` parts and can't be sent (409 on send). */
export function EsignBlanksWarning({ className }: { className?: string }) {
  return (
    <p
      className={cn(
        "flex items-start gap-2 rounded-xl px-3 py-2.5 text-sm font-medium",
        ESIGN_TONE_CLASS.amber,
        className,
      )}
    >
      <IconAlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
      {ESIGN_BLANKS_WARNING}
    </p>
  );
}

export interface EsignPackageDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Edit this built package; `null` builds a new one. */
  template: EsignTemplateRead | null;
  /** The company's documents (`GET /esign/forms`), to pick from. */
  forms: EsignFormRead[];
}

/**
 * "New package" / "Edit package" — a package built from the company's
 * documents: name, kind, position types (none = any) and the documents in
 * order, each sent with the package or on the start date. Saved with
 * `POST /esign/templates/packages` or `PUT /esign/templates/{uuid}/package`;
 * a refusal (422) shows as sent.
 */
export function EsignPackageDialog({
  open,
  onOpenChange,
  template,
  forms,
}: EsignPackageDialogProps) {
  const isEdit = Boolean(template);
  const save = useSaveEsignPackageMutation();
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<EsignPackageFormValues>({
    resolver: zodResolver(esignPackageFormSchema) as unknown as Resolver<EsignPackageFormValues>,
    defaultValues: packageFormDefaults(template),
  });
  const { reset } = form;
  const documents = useFieldArray({ control: form.control, name: "documents" });
  const picked = useWatch({ control: form.control, name: "documents" });

  // Every opening starts from the template (or blank).
  const templateUuid = template?.uuid ?? null;
  useEffect(() => {
    if (!open) return;
    reset(packageFormDefaults(template));
    setServerError(null);
    // The template object changes on every refetch; re-seed only when another one opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, templateUuid]);

  const formsByUuid = useMemo(() => new Map(forms.map((f) => [f.uuid, f])), [forms]);
  const pickedUuids = new Set((picked ?? []).map((doc) => doc.form_uuid));
  const addable = forms.filter((f) => !pickedUuids.has(f.uuid));
  const hasBlanks = packageHasBlanks(picked ?? [], formsByUuid);

  // Hiring's codes, plus any other code the package already carries.
  const positionOptions = [
    ...ESIGN_POSITION_TYPE_OPTIONS,
    ...(template?.position_types ?? [])
      .filter((code) => !ESIGN_POSITION_TYPE_OPTIONS.some((option) => option.value === code))
      .map((code) => ({ value: code, label: esignPositionTypeLabel(code) })),
  ];
  const documentsError =
    form.formState.errors.documents?.root?.message ?? form.formState.errors.documents?.message;

  const onSubmit = (values: EsignPackageFormValues) => {
    setServerError(null);
    save.mutate(
      { uuid: template?.uuid ?? null, body: packageFormToBuild(values) },
      {
        onSuccess: (saved) => {
          showSuccessToast(
            isEdit ? `Package saved. Now version ${saved.version}.` : "Package created.",
          );
          onOpenChange(false);
        },
        onError: (error) => setServerError(getErrorMessage(error)),
      },
    );
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!save.isPending) onOpenChange(next);
      }}
      title={isEdit ? "Edit package" : "New package"}
      size="xl"
      keepOnOutsidePress
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-9 w-[100px] rounded-xl border-line"
            disabled={save.isPending}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            className="h-9 w-[100px] rounded-xl"
            disabled={save.isPending}
          >
            {save.isPending ? <Spinner className="size-4" /> : null}
            Save
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form
          id={FORM_ID}
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-6"
          noValidate
        >
          <EsignServerError message={serverError} />

          <Section title="Package">
            <EditFieldRow>
              <EditTextField control={form.control} name="name" label="Name" required />
              <EditSelectField
                control={form.control}
                name="kind"
                label="Kind"
                options={ESIGN_PACKAGE_KIND_OPTIONS}
                required
              />
            </EditFieldRow>
            <FormField
              control={form.control}
              name="position_types"
              render={({ field }) => (
                <FormItem className="flex flex-col gap-2 rounded-xl border border-line px-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                    <span className="text-sm font-medium text-label">Position types</span>
                    {positionOptions.map((option) => (
                      <label
                        key={option.value}
                        className="inline-flex cursor-pointer items-center gap-2 text-sm text-label"
                      >
                        <Checkbox
                          checked={field.value.includes(option.value)}
                          onCheckedChange={(next) =>
                            field.onChange(
                              next
                                ? [...field.value, option.value]
                                : field.value.filter((code) => code !== option.value),
                            )
                          }
                        />
                        {option.label}
                      </label>
                    ))}
                  </div>
                  <p className="text-xs text-label-tertiary">None checked means every position.</p>
                  <FormMessage />
                </FormItem>
              )}
            />
          </Section>

          <Section
            title="Documents"
            hint="In the order the driver signs them. A document you countersign comes to you after the driver."
          >
            {hasBlanks ? <EsignBlanksWarning /> : null}
            {documentsError ? (
              <p role="alert" className="text-sm font-medium text-accent-red">
                {documentsError}
              </p>
            ) : null}

            {documents.fields.length ? (
              <ol className="flex flex-col divide-y divide-line overflow-hidden rounded-xl border border-line">
                {documents.fields.map((row, index) => {
                  const doc = formsByUuid.get(row.form_uuid);
                  const reason = doc ? formUnpickableReason(doc) : null;
                  return (
                    <li key={row.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
                      <span className="w-5 shrink-0 text-sm text-label-tertiary tabular-nums">
                        {index + 1}
                      </span>
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="truncate text-sm font-medium text-label">
                          {doc?.name ?? "A deleted document"}
                        </span>
                        {doc ? (
                          <span className="text-xs text-label-secondary">
                            {[esignFormSourceMeta(doc.source).label, doc.rule]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        ) : null}
                        {reason ? (
                          <span className="text-xs font-medium text-accent-red">{reason}</span>
                        ) : null}
                      </div>
                      <FormField
                        control={form.control}
                        name={`documents.${index}.send_on`}
                        render={({ field }) => (
                          <Select value={field.value} onValueChange={field.onChange}>
                            <SelectTrigger
                              aria-label="When it's sent"
                              className="h-9 w-[180px] shrink-0 rounded-[10px] border-line bg-surface shadow-none"
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {ESIGN_SEND_ON_OPTIONS.map((option) => (
                                <SelectItem key={option.value} value={option.value}>
                                  {option.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      />
                      <div className="flex shrink-0 items-center gap-1">
                        <GridRowIconButton
                          label="Move up"
                          disabled={index === 0}
                          onClick={() => documents.swap(index, index - 1)}
                        >
                          <IconChevronDown className="rotate-180" aria-hidden />
                        </GridRowIconButton>
                        <GridRowIconButton
                          label="Move down"
                          disabled={index === documents.fields.length - 1}
                          onClick={() => documents.swap(index, index + 1)}
                        >
                          <IconChevronDown aria-hidden />
                        </GridRowIconButton>
                        <GridRowIconButton
                          label="Remove"
                          destructive
                          onClick={() => documents.remove(index)}
                        >
                          <IconTrash01 aria-hidden />
                        </GridRowIconButton>
                      </div>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="rounded-xl border border-dashed border-line px-3 py-3 text-sm text-label-secondary">
                No documents yet. Add the first one below.
              </p>
            )}

            {addable.length ? (
              <Select
                value=""
                onValueChange={(uuid) =>
                  documents.append({ form_uuid: uuid, send_on: SEND_WITH_PACKAGE })
                }
              >
                <SelectTrigger
                  aria-label="Add a document"
                  className="h-9 w-full rounded-[10px] border-line bg-surface shadow-none sm:w-[320px]"
                >
                  <SelectValue placeholder="Add a document" />
                </SelectTrigger>
                <SelectContent>
                  {addable.map((doc) => {
                    const reason = formUnpickableReason(doc);
                    return (
                      <SelectItem key={doc.uuid} value={doc.uuid} disabled={Boolean(reason)}>
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate">{doc.name}</span>
                          {reason ? (
                            <span className="text-xs text-label-tertiary">{reason}</span>
                          ) : null}
                        </span>
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            ) : null}
          </Section>
        </form>
      </Form>
    </FormModal>
  );
}
