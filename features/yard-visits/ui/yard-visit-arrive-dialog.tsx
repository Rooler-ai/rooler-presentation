"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import type {
  ChecklistItem,
  YardVisitArriveRead,
  YardVisitRead,
} from "@/shared/api/generated/models";
import { logger } from "@/shared/lib/logger";
import { yardVisitArriveFormSchema, type YardVisitArriveFormValues } from "@/shared/schemas";
import { EditTextField, EditTextareaField, FormModal, FormModalFooter } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { IconPlus, IconTrash01 } from "@/shared/ui/icons";

import {
  useArriveYardVisit,
  useUploadYardVisitPhoto,
  useYardSettings,
} from "../hooks/use-yard-visits";
import {
  arriveBody,
  arriveFormDefaults,
  arriveOutcomeLines,
  checklistAsksOdometer,
  isDamageItem,
} from "../model/arrive";

type UploadedPhoto = { uuid: string; name: string };

/**
 * Check a driver in with the checklist of the visit's purpose. The checklist
 * route wants one company, so it is pinned to the visit's. Photos upload as
 * they are picked, so a refused check-in (a required item, a truck another
 * driver holds) can be corrected and sent again without uploading them twice.
 */
export function YardVisitArriveDialog({
  visit,
  open,
  onOpenChange,
}: {
  visit: YardVisitRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const settings = useYardSettings(open ? visit.company.uuid : null);
  const items = useMemo(
    () => settings.data?.checklists.find((l) => l.purpose === visit.purpose)?.items ?? [],
    [settings.data, visit.purpose],
  );
  const [result, setResult] = useState<YardVisitArriveRead | null>(null);

  useEffect(() => {
    if (open) setResult(null);
  }, [open]);

  if (!open) return null;

  if (result) {
    return (
      <FormModal
        open={open}
        onOpenChange={onOpenChange}
        title="Driver checked in"
        size="sm"
        footer={
          <div className="flex justify-end">
            <Button type="button" onClick={() => onOpenChange(false)}>
              Done
            </Button>
          </div>
        }
      >
        <ArriveOutcome result={result} />
      </FormModal>
    );
  }

  if (visit.purpose === "truck_change" && !visit.new_truck) {
    return (
      <FormModal
        open={open}
        onOpenChange={onOpenChange}
        title="Check in"
        size="sm"
        footer={
          <div className="flex justify-end">
            <Button type="button" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </div>
        }
      >
        <p className="text-sm text-label">
          Pick the truck the driver leaves with first. Edit this visit to add the new truck.
        </p>
      </FormModal>
    );
  }

  if (settings.isPending || settings.isError || !settings.data) {
    return (
      <FormModal open={open} onOpenChange={onOpenChange} title="Check in" size="md">
        {settings.isError ? (
          <CompactErrorFallback
            message="Couldn't load the checklist."
            onRetry={() => void settings.refetch()}
          />
        ) : (
          <Skeleton className="h-48 rounded-xl" aria-busy />
        )}
      </FormModal>
    );
  }

  return (
    <ArriveForm visit={visit} items={items} onOpenChange={onOpenChange} onArrived={setResult} />
  );
}

function ArriveOutcome({ result }: { result: YardVisitArriveRead }) {
  const lines = arriveOutcomeLines(result);
  if (lines.length === 0) {
    return <p className="text-sm text-label">Saved. Nothing else changed.</p>;
  }
  return (
    <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm text-label">
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

function PhotoItemField({
  item,
  photos,
  pending,
  uploading,
  onAdd,
  onRemove,
}: {
  item: ChecklistItem;
  photos: readonly UploadedPhoto[];
  pending: boolean;
  uploading: boolean;
  onAdd: (files: File[]) => Promise<void>;
  onRemove: (uuid: string) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-line p-3">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-label">
          {item.label}
          {item.required ? <span className="text-accent-red"> *</span> : null}
        </span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={pending}
          onClick={() => fileInput.current?.click()}
        >
          <IconPlus className="mr-1 size-4" />
          {uploading ? "Uploading…" : "Add photos"}
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(event) => {
            void onAdd(Array.from(event.target.files ?? []));
            event.target.value = "";
          }}
        />
      </div>
      {photos.map((photo) => (
        <div
          key={photo.uuid}
          className="flex items-center justify-between gap-2 text-sm text-label"
        >
          <span className="truncate">{photo.name}</span>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label={`Remove ${photo.name}`}
            disabled={pending}
            onClick={() => onRemove(photo.uuid)}
          >
            <IconTrash01 className="size-4" />
          </Button>
        </div>
      ))}
      {isDamageItem(item) ? (
        <p className="text-[13px] text-label-secondary">
          Any photo here opens a card so someone can look at the damage.
        </p>
      ) : null}
    </div>
  );
}

const YES_NO = [
  { value: true, label: "Yes" },
  { value: false, label: "No" },
] as const;

function ArriveForm({
  visit,
  items,
  onOpenChange,
  onArrived,
}: {
  visit: YardVisitRead;
  items: ChecklistItem[];
  onOpenChange: (open: boolean) => void;
  onArrived: (result: YardVisitArriveRead) => void;
}) {
  const formId = useId();
  const arrive = useArriveYardVisit(visit.uuid);
  const upload = useUploadYardVisitPhoto(visit.uuid);
  const [photos, setPhotos] = useState<Record<string, UploadedPhoto[]>>({});
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const uploading = uploadingKey !== null;
  const pending = arrive.isPending || uploading;

  const form = useForm<YardVisitArriveFormValues>({
    resolver: zodResolver(yardVisitArriveFormSchema),
    defaultValues: arriveFormDefaults(items),
  });

  const photoItems = items.filter((item) => item.kind === "photos");
  const showOdometer = !checklistAsksOdometer(items);

  const addPhotos = async (key: string, files: File[]) => {
    setUploadingKey(key);
    try {
      for (const file of files) {
        const saved = await upload.mutateAsync(file);
        setPhotos((current) => ({
          ...current,
          [key]: [...(current[key] ?? []), { uuid: saved.uuid, name: saved.name ?? file.name }],
        }));
      }
    } catch (error) {
      // The hook showed the toast; the files uploaded before this one are kept.
      logger.captureException(error, { source: "YardVisitArrivePhotos" });
    } finally {
      setUploadingKey(null);
    }
  };

  const submit = form.handleSubmit((values) => {
    arrive.mutate(
      arriveBody(
        items,
        values,
        Object.fromEntries(
          Object.entries(photos).map(([key, list]) => [key, list.map((photo) => photo.uuid)]),
        ),
      ),
      { onSuccess: onArrived },
    );
  });

  return (
    <FormModal
      open
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title="Check in"
      size="md"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => onOpenChange(false)}
          submitLabel="Check in"
          pendingLabel="Checking in…"
          isPending={pending}
        />
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-3">
          <p className="text-sm text-label-secondary">
            {visit.driver.name ?? "Driver"} · {visit.purpose_label}
          </p>
          {items.length === 0 ? (
            <p className="text-sm text-label-secondary">This visit has no checklist.</p>
          ) : null}
          {items.map((item, index) => {
            if (item.kind === "photos") return null;
            const name = `answers.${index}.value` as const;
            if ((item.kind ?? "check") === "check") {
              return (
                <FormField
                  key={item.key}
                  control={form.control}
                  name={name}
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm text-label">
                          {item.label}
                          {item.required ? <span className="text-accent-red"> *</span> : null}
                        </span>
                        <div className="flex shrink-0 gap-1">
                          {YES_NO.map((option) => (
                            <Button
                              key={option.label}
                              type="button"
                              size="sm"
                              variant={field.value === option.value ? "default" : "outline"}
                              aria-pressed={field.value === option.value}
                              disabled={pending}
                              onClick={() =>
                                field.onChange(field.value === option.value ? null : option.value)
                              }
                            >
                              {option.label}
                            </Button>
                          ))}
                        </div>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              );
            }
            return (
              <EditTextField
                key={item.key}
                control={form.control}
                name={name}
                label={item.label}
                required={item.required}
                inputMode={item.kind === "number" ? "numeric" : undefined}
                disabled={pending}
              />
            );
          })}

          {photoItems.map((item) => (
            <PhotoItemField
              key={item.key}
              item={item}
              photos={photos[item.key] ?? []}
              pending={pending}
              uploading={uploadingKey === item.key}
              onAdd={(files) => addPhotos(item.key, files)}
              onRemove={(uuid) =>
                setPhotos((current) => ({
                  ...current,
                  [item.key]: (current[item.key] ?? []).filter((p) => p.uuid !== uuid),
                }))
              }
            />
          ))}

          {showOdometer ? (
            <EditTextField
              control={form.control}
              name="odometer"
              label="Odometer"
              inputMode="numeric"
              disabled={pending}
            />
          ) : null}
          <EditTextareaField control={form.control} name="note" label="Note" disabled={pending} />
        </form>
      </Form>
    </FormModal>
  );
}
