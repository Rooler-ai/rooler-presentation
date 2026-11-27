"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { Controller, useFieldArray, useForm, useWatch, type Control } from "react-hook-form";

import {
  SOP_LINK_TARGET_LABELS,
  SOP_LINK_TARGET_TYPES,
  type SopDetail,
  type SopLinkTargetType,
} from "@/entities/sop";
import { getApiErrorMessage, httpStatusOf } from "@/shared/lib";
import { FormModal, FormModalFooter, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { ComboboxSelector } from "@/shared/ui/components/combobox-selector";
import { Input } from "@/shared/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { IconPlus, IconTrash01 } from "@/shared/ui/icons";

import {
  useSetSopLinksMutation,
  useSopLinkTargetOptions,
  useSopLinkTargetTypesAllowed,
  type SopPickedTargetType,
} from "../../hooks";
import {
  SOP_MAX_LINKS,
  emptySopLinkRow,
  sopLinkTakesRef,
  sopLinksFormSchema,
  sopLinksFormToWrite,
  sopLinksToForm,
  unknownSopLinks,
  type SopLinksFormValues,
} from "../../lib";

const FORM_ID = "sop-edit-links-form";

/** The picker of one row's target, over its type's list; a type this person can't list reads as text. */
function TargetPicker({
  control,
  index,
  type,
  listable,
  excludeUuid,
  disabled,
  onPicked,
}: {
  control: Control<SopLinksFormValues>;
  index: number;
  type: SopPickedTargetType;
  listable: boolean;
  excludeUuid: string;
  disabled: boolean;
  /** The picked target's name, kept beside its uuid. */
  onPicked: (name: string) => void;
}) {
  const query = useSopLinkTargetOptions(type, listable);
  const name = useWatch({ control, name: `links.${index}.target_name` });

  return (
    <Controller
      control={control}
      name={`links.${index}.target`}
      render={({ field, fieldState }) => {
        if (!listable) {
          return (
            <span className="flex h-9 min-w-0 flex-1 items-center truncate text-sm text-label">
              {name || "—"}
            </span>
          );
        }
        const loaded = (query.data ?? []).filter((option) => option.value !== excludeUuid);
        // The picked target stays nameable before (or without) its list.
        const options =
          field.value && !loaded.some((option) => option.value === field.value)
            ? [{ value: field.value, label: name || field.value }, ...loaded]
            : loaded;
        return (
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <ComboboxSelector
              value={field.value || null}
              onChange={(next) => {
                field.onChange(next ?? "");
                onPicked(options.find((option) => option.value === next)?.label ?? "");
              }}
              options={options}
              placeholder={`Pick a ${SOP_LINK_TARGET_LABELS[type].toLowerCase()}`}
              searchPlaceholder="Search…"
              emptyMessage={
                query.isError
                  ? getApiErrorMessage(query.error, "Couldn't load the list.")
                  : "Nothing to pick."
              }
              isLoading={query.isLoading}
              enableLocalFilter
              disabled={disabled}
              className="h-9 w-full"
            />
            {fieldState.error?.message ? (
              <p className="text-xs text-accent-red">{fieldState.error.message}</p>
            ) : null}
          </div>
        );
      }}
    />
  );
}

/**
 * Edit what the SOP links to (`PUT …/links` — the whole list, up to 50).
 * Lessons, templates and other SOPs are picked from their lists (the types
 * whose list this person may read; a row of another type is kept as it is),
 * a binder document type from `GET /fleet/binders/document-types`, a
 * regulation is typed ("49 CFR 392.9"). The label is optional: empty, the
 * target's own name. The backend's refusals (a target that isn't the
 * organization's, an SOP linking to itself) show in the dialog as sent.
 * Mount it only while open.
 */
export function EditSopLinksDialog({
  sop,
  open,
  onOpenChange,
}: {
  sop: SopDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const save = useSetSopLinksMutation();
  const pending = save.isPending;
  const allowed = useSopLinkTargetTypesAllowed();
  const [formError, setFormError] = useState<string | null>(null);
  const unknown = useMemo(() => unknownSopLinks(sop.links), [sop.links]);

  const form = useForm<SopLinksFormValues>({
    resolver: zodResolver(sopLinksFormSchema),
    defaultValues: sopLinksToForm(sop.links),
  });
  const rows = useFieldArray({ control: form.control, name: "links" });
  const types = useWatch({ control: form.control, name: "links" });
  const atCap = rows.fields.length >= SOP_MAX_LINKS;

  const typeOptions = (current: SopLinkTargetType) =>
    SOP_LINK_TARGET_TYPES.filter(
      (type) =>
        type === current || type === "regulation" || allowed.has(type as SopPickedTargetType),
    );

  const onSubmit = form.handleSubmit((values) => {
    setFormError(null);
    save.mutate(
      { sopUuid: sop.uuid, links: sopLinksFormToWrite(values) },
      {
        onSuccess: () => {
          showSuccessToast("Related links saved.");
          onOpenChange(false);
        },
        onError: (error) => {
          const status = httpStatusOf(error);
          if (status === 404 || status === 409 || status === 422) {
            setFormError(getApiErrorMessage(error, "Couldn't save the links."));
            return;
          }
          showApiErrorToast(error, "Couldn't save the links.");
        },
      },
    );
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title="Related"
      size="lg"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={FORM_ID}
          onCancel={() => onOpenChange(false)}
          submitLabel="Save"
          isPending={pending}
        />
      }
    >
      <form
        id={FORM_ID}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void onSubmit();
        }}
        className="flex flex-col gap-3"
      >
        <p className="px-1 text-sm text-label-secondary">
          Lessons, templates, binder documents, regulations and other SOPs that go with {sop.title}.
          Leave the label empty to use the target&apos;s own name.
        </p>
        {unknown.length > 0 ? (
          <p role="alert" className="px-1 text-sm text-accent-orange">
            {unknown.length === 1 ? "One link is" : `${unknown.length} links are`} of a kind this
            page doesn&apos;t show yet; saving here removes {unknown.length === 1 ? "it" : "them"}.
          </p>
        ) : null}

        {rows.fields.length === 0 ? (
          <p className="px-1 text-sm text-label-tertiary">Nothing linked yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {rows.fields.map((row, index) => {
              const type = types?.[index]?.target_type ?? row.target_type;
              const byRef = sopLinkTakesRef(type);
              const targetError = form.formState.errors.links?.[index]?.target?.message;
              return (
                <li
                  key={row.id}
                  className="flex flex-col gap-2 rounded-xl border border-line p-3 sm:flex-row sm:items-start"
                >
                  <Controller
                    control={form.control}
                    name={`links.${index}.target_type`}
                    render={({ field }) => (
                      <Select
                        value={field.value}
                        onValueChange={(next) => {
                          field.onChange(next);
                          form.setValue(`links.${index}.target`, "");
                          form.setValue(`links.${index}.target_name`, "");
                        }}
                        disabled={pending}
                      >
                        <SelectTrigger
                          className="h-9 w-full shrink-0 rounded-[10px] border-line shadow-none sm:w-48"
                          aria-label={`Link ${index + 1} kind`}
                        >
                          <SelectValue>{SOP_LINK_TARGET_LABELS[field.value]}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {typeOptions(field.value).map((option) => (
                            <SelectItem key={option} value={option}>
                              {SOP_LINK_TARGET_LABELS[option]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {type === "regulation" ? (
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <Input
                        placeholder="49 CFR 392.9"
                        aria-label={`Link ${index + 1} regulation`}
                        aria-invalid={Boolean(targetError)}
                        className="h-9"
                        disabled={pending}
                        {...form.register(`links.${index}.target`)}
                      />
                      {targetError ? (
                        <p className="text-xs text-accent-red">{targetError}</p>
                      ) : null}
                    </div>
                  ) : (
                    <TargetPicker
                      // A new kind is a new list.
                      key={type}
                      control={form.control}
                      index={index}
                      type={type as SopPickedTargetType}
                      listable={allowed.has(type as SopPickedTargetType)}
                      excludeUuid={byRef ? "" : sop.uuid}
                      disabled={pending}
                      onPicked={(name) => form.setValue(`links.${index}.target_name`, name)}
                    />
                  )}
                  <Input
                    placeholder="Label (optional)"
                    aria-label={`Link ${index + 1} label`}
                    className="h-9 sm:w-44"
                    disabled={pending}
                    {...form.register(`links.${index}.label`)}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-9 shrink-0 text-label-secondary"
                    aria-label={`Remove link ${index + 1}`}
                    disabled={pending}
                    onClick={() => rows.remove(index)}
                  >
                    <IconTrash01 className="size-4" />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            className="h-8 gap-1.5 rounded-[10px] border-line px-3 shadow-none"
            disabled={pending || atCap}
            onClick={() => rows.append(emptySopLinkRow())}
          >
            <IconPlus className="size-4" aria-hidden />
            Add a link
          </Button>
          {atCap ? (
            <span className="text-xs text-label-secondary">
              An SOP links to up to {SOP_MAX_LINKS} things.
            </span>
          ) : null}
        </div>
        {formError ? (
          <p role="alert" className="px-1 text-sm text-accent-red">
            {formError}
          </p>
        ) : null}
      </form>
    </FormModal>
  );
}
