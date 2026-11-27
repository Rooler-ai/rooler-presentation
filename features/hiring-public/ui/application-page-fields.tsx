"use client";

import { useFormContext, useWatch } from "react-hook-form";

import { cn } from "@/shared/lib/cn";
import { IconCheckCircle, IconPlus, IconTrash01 } from "@/shared/ui/icons";

import {
  ENTRY_ID,
  REQUIRED_GROUPS,
  SLOT_ACCEPT,
  emptyEntry,
  fileDocType,
  groupMembers,
  isPageSkipped,
  isPickedDocType,
  isShown,
  visibleFields,
  type ApplicationUpload,
  type ApplicationValues,
  type FormField,
  type FormPage,
} from "../model/application-form";
import { ApplicationField, fieldSpan } from "./application-field";
import { ApplicationUploadField } from "./application-upload-field";

export interface ApplicationUploads {
  slots: Record<string, ApplicationUpload>;
  supporting: ApplicationUpload[];
}

interface PageFieldsProps {
  token: string;
  page: FormPage;
  last4: Record<string, string | null>;
  restrictedAnswered: readonly string[];
  uploads: ApplicationUploads;
  onUploaded: (upload: ApplicationUpload) => void;
}

/**
 * The fields of one page, straight from the definition: page fields in order,
 * each `group` item opening its repeat block (its member fields and `add` item
 * are drawn inside it), `note` as a line of text, `file` as an upload well
 * sending its own `doc_type` (the license photos, the medical card, page 16's
 * picked document type).
 * `show_if` hides a field until its rule holds; the skip rule replaces the page.
 */
export function ApplicationPageFields(props: PageFieldsProps) {
  const { page, last4, restrictedAnswered, uploads } = props;
  const values = useWatch<ApplicationValues>() as ApplicationValues;

  if (isPageSkipped(page, values)) {
    return (
      <p className="flex items-start gap-2 rounded-2xl border border-accent-green/30 bg-accent-green/5 p-3 text-sm font-medium text-label-secondary">
        <IconCheckCircle className="mt-0.5 size-4 shrink-0 text-accent-green" />
        {page.skip_rule?.message}
      </p>
    );
  }

  const hasSupporting = uploads.supporting.length > 0;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-6">
      {visibleFields(page).map((field) => {
        if (field.group != null || field.type === "add") return null;
        if (!isShown(field, values)) return null;
        const span = fieldSpan(field.type);

        if (field.type === "group" && field.repeat) {
          return (
            <div key={field.key} className="sm:col-span-6">
              <ApplicationRepeatGroup
                group={field}
                page={page}
                last4={last4}
                restrictedAnswered={restrictedAnswered}
              />
            </div>
          );
        }
        if (field.type === "note") {
          // Page 16's "No documents uploaded yet." stands in for the list.
          if (hasSupporting) return null;
          return (
            <p
              key={field.key}
              className="text-center text-sm font-medium text-label-tertiary sm:col-span-6"
            >
              {field.label}
            </p>
          );
        }
        if (field.type === "file") {
          const docType = fileDocType(field, values);
          const isSupporting = isPickedDocType(field);
          const slotted = docType ? uploads.slots[docType] : undefined;
          return (
            <div key={field.key} className={span}>
              <ApplicationUploadField
                token={props.token}
                label={field.label}
                hint={field.hint ?? null}
                accept={field.accept?.length ? field.accept : SLOT_ACCEPT}
                docType={docType}
                disabledReason={isSupporting ? "Pick a document type above first." : null}
                uploaded={isSupporting ? uploads.supporting : slotted ? [slotted] : []}
                onUploaded={props.onUploaded}
              />
            </div>
          );
        }
        return (
          <div key={field.key} className={span}>
            <ApplicationField
              field={field}
              name={field.key}
              last4={last4[field.key]}
              restrictedAnswered={restrictedAnswered.includes(field.key)}
              readOnly={Boolean(field.read_only)}
            />
          </div>
        );
      })}
    </div>
  );
}

/**
 * A repeat group (`addresses`, `employers`, accident / violation rows): one key
 * holding a list of entries, each drawn with the group's member fields. Address
 * and work history keep at least one entry; the rest can be emptied.
 */
function ApplicationRepeatGroup({
  group,
  page,
  last4,
  restrictedAnswered,
}: {
  group: FormField;
  page: FormPage;
  last4: Record<string, string | null>;
  restrictedAnswered: readonly string[];
}) {
  const repeat = group.repeat as string;
  const { setValue, clearErrors } = useFormContext<ApplicationValues>();
  const watched = useWatch<ApplicationValues>({ name: repeat });
  const entries = (Array.isArray(watched) ? watched : []) as ApplicationValues[];
  const members = groupMembers(page, repeat);
  const addItem = visibleFields(page).find(
    (field) => field.type === "add" && field.repeat === repeat,
  );
  const keepOne = REQUIRED_GROUPS.has(repeat);

  const update = (next: ApplicationValues[]) => {
    setValue(repeat, next, { shouldDirty: true });
    clearErrors(repeat);
  };

  return (
    <div className="flex flex-col gap-3">
      {entries.map((entry, index) => (
        <fieldset
          key={typeof entry[ENTRY_ID] === "string" ? entry[ENTRY_ID] : index}
          className="flex flex-col gap-4 rounded-2xl border border-line p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <legend className="text-xs font-semibold tracking-wide text-label-tertiary uppercase">
              {group.label} {index + 1}
            </legend>
            {keepOne && entries.length <= 1 ? null : (
              <button
                type="button"
                onClick={() => update(entries.filter((_, at) => at !== index))}
                aria-label={`Remove ${group.label.toLowerCase()} ${index + 1}`}
                className="-m-2 flex size-11 items-center justify-center rounded-xl text-label-tertiary hover:bg-surface-secondary hover:text-accent-red md:size-9"
              >
                <IconTrash01 className="size-5" />
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-6">
            {members.map((member) =>
              isShown(member, entry) ? (
                <div key={member.key} className={fieldSpan(member.type)}>
                  <ApplicationField
                    field={member}
                    name={`${repeat}.${index}.${member.key}`}
                    last4={last4[member.key]}
                    restrictedAnswered={restrictedAnswered.includes(member.key)}
                  />
                </div>
              ) : null,
            )}
          </div>
        </fieldset>
      ))}
      <button
        type="button"
        onClick={() => update([...entries, emptyEntry(members)])}
        className={cn(
          "flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line text-sm font-semibold text-primary hover:bg-surface-secondary",
        )}
      >
        <IconPlus className="size-5" />
        {addItem?.label ?? `Add ${group.label.toLowerCase()}`}
      </button>
    </div>
  );
}
