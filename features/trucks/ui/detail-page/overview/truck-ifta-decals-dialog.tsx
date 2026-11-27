"use client";

import { useEffect, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { IftaDecalRead } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { iftaDecalFormSchema, type IftaDecalFormValues } from "@/shared/schemas";
import {
  ConfirmDialog,
  EditDateField,
  EditFieldRow,
  EditTextareaField,
  EditTextField,
  FormModal,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconEdit02, IconPlus, IconTrash01 } from "@/shared/ui/icons";

import { useTruckIftaDecalMutations, useTruckIftaDecalsQuery } from "../../../hooks";
import {
  emptyIftaDecalForm,
  iftaDecalFormToRequest,
  iftaDecalToForm,
} from "../../../lib/ifta-decal-form";

const FORM_ID = "truck-ifta-decal-form";

type Mode = { kind: "list" } | { kind: "create" } | { kind: "edit"; decal: IftaDecalRead };

const digitsOnly = (raw: string) => raw.replace(/\D/g, "").slice(0, 4);
const jurisdictionCode = (raw: string) =>
  raw
    .replace(/[^a-z]/gi, "")
    .toUpperCase()
    .slice(0, 2);

/** "Base TX · Ordered Oct 20, 2026 · Received Oct 28, 2026" — the dates set so far. */
const decalMeta = (decal: IftaDecalRead) =>
  [
    decal.base_jurisdiction ? `Base ${decal.base_jurisdiction}` : null,
    decal.ordered_on ? `Ordered ${formatDate(decal.ordered_on)}` : null,
    decal.received_on ? `Received ${formatDate(decal.received_on)}` : null,
    decal.applied_on ? `Applied ${formatDate(decal.applied_on)}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

function DecalRow({
  decal,
  canUpdate,
  onEdit,
  onDelete,
}: {
  decal: IftaDecalRead;
  canUpdate: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const meta = decalMeta(decal);
  return (
    <li className="flex items-start gap-3 p-3">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-sm/5 font-semibold text-label">
          {decal.year}
          {decal.decal_numbers ? (
            <span className="font-medium text-label-secondary"> · {decal.decal_numbers}</span>
          ) : null}
        </p>
        <p className="text-sm/5 font-medium text-label-tertiary">
          {meta || "Nothing recorded beyond the year yet."}
        </p>
        {decal.note ? <p className="text-sm/5 text-label-secondary">{decal.note}</p> : null}
      </div>
      {canUpdate ? (
        <div className="flex shrink-0 gap-1">
          <Button
            variant="ghost"
            className="size-8 p-0"
            aria-label={`Edit ${decal.year} decals`}
            onClick={onEdit}
          >
            <IconEdit02 className="size-4" aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            className="size-8 p-0 text-accent-red"
            aria-label={`Delete ${decal.year} decals`}
            onClick={onDelete}
          >
            <IconTrash01 className="size-4" aria-hidden="true" />
          </Button>
        </div>
      ) : null}
    </li>
  );
}

/**
 * The truck's IFTA decals (§35), opened from the compliance card's "IFTA
 * decals" row: one record per license year (Jan 1 – Dec 31), newest first —
 * the decal numbers, the base jurisdiction and when they were ordered,
 * received and applied. With `truck:update` a year is added, edited (in the
 * same dialog, the list giving way to the form) or deleted. The compliance
 * row follows the records: this year's on file → green; from Oct 1 without
 * next year's → "Order {year}".
 */
export function TruckIftaDecalsDialog({
  truckUuid,
  truckNumber,
  open,
  onOpenChange,
}: {
  truckUuid: string;
  truckNumber: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const canUpdate = useCan(PERMISSIONS.TRUCK_UPDATE);
  const { data: decals, isLoading, isError } = useTruckIftaDecalsQuery(truckUuid, open);
  const { create, update, remove } = useTruckIftaDecalMutations(truckUuid);
  const [mode, setMode] = useState<Mode>({ kind: "list" });
  const [deleting, setDeleting] = useState<IftaDecalRead | null>(null);

  const form = useForm<IftaDecalFormValues>({
    resolver: zodResolver(iftaDecalFormSchema) as unknown as Resolver<IftaDecalFormValues>,
    defaultValues: emptyIftaDecalForm(),
  });

  // Every opening starts on the list.
  useEffect(() => {
    if (!open) setMode({ kind: "list" });
  }, [open]);

  const startCreate = () => {
    form.reset(emptyIftaDecalForm());
    setMode({ kind: "create" });
  };
  const startEdit = (decal: IftaDecalRead) => {
    form.reset(iftaDecalToForm(decal));
    setMode({ kind: "edit", decal });
  };

  const isSaving = create.isPending || update.isPending;

  const onSubmit = async (values: IftaDecalFormValues) => {
    const body = iftaDecalFormToRequest(values);
    try {
      if (mode.kind === "edit") {
        await update.mutateAsync({ decalUuid: mode.decal.uuid, body });
        showSuccessToast(`${body.year} decals updated`);
      } else {
        await create.mutateAsync(body);
        showSuccessToast(`${body.year} decals recorded`);
      }
      setMode({ kind: "list" });
    } catch (error) {
      // 409: the year already has a record — the server's sentence says to edit it.
      showApiErrorToast(error, "Couldn't save the decals.");
    }
  };

  const confirmDelete = () => {
    if (!deleting) return;
    remove.mutate(deleting.uuid, {
      onSuccess: () => {
        showSuccessToast(`${deleting.year} decals deleted`);
        setDeleting(null);
      },
      onError: (error) => showApiErrorToast(error, "Couldn't delete the decals."),
    });
  };

  const inForm = mode.kind !== "list";
  const title = truckNumber ? `IFTA decals · Truck ${truckNumber}` : "IFTA decals";

  const footer = inForm ? (
    <>
      <Button
        type="button"
        variant="outline"
        className="h-9 rounded-[10px]"
        onClick={() => setMode({ kind: "list" })}
        disabled={isSaving}
      >
        Back
      </Button>
      <Button type="submit" form={FORM_ID} className="h-9 rounded-[10px]" disabled={isSaving}>
        {isSaving ? <Spinner className="size-4" /> : null}
        Save
      </Button>
    </>
  ) : (
    <>
      <Button
        type="button"
        variant="outline"
        className="h-9 rounded-[10px]"
        onClick={() => onOpenChange(false)}
      >
        Close
      </Button>
      {canUpdate ? (
        <Button type="button" className="h-9 rounded-[10px]" onClick={startCreate}>
          <IconPlus className="size-4" aria-hidden="true" />
          Add a year
        </Button>
      ) : null}
    </>
  );

  return (
    <>
      <FormModal open={open} onOpenChange={onOpenChange} title={title} footer={footer}>
        {inForm ? (
          <Form {...form}>
            <form
              id={FORM_ID}
              onSubmit={form.handleSubmit(onSubmit)}
              className="flex flex-col gap-1.5"
            >
              <EditFieldRow>
                <EditTextField
                  control={form.control}
                  name="year"
                  label="License year"
                  required
                  inputMode="numeric"
                  sanitize={digitsOnly}
                />
                <EditTextField
                  control={form.control}
                  name="base_jurisdiction"
                  label="Base jurisdiction"
                  placeholder="TX"
                  sanitize={jurisdictionCode}
                />
              </EditFieldRow>
              <EditTextField
                control={form.control}
                name="decal_numbers"
                label="Decal numbers"
                placeholder="As printed, e.g. TX 0482113 / 0482114"
              />
              <EditFieldRow>
                <EditDateField control={form.control} name="ordered_on" label="Ordered" />
                <EditDateField control={form.control} name="received_on" label="Received" />
                <EditDateField control={form.control} name="applied_on" label="Applied" />
              </EditFieldRow>
              <EditTextareaField
                control={form.control}
                name="note"
                label="Note"
                placeholder="Anything the next person should know"
              />
            </form>
          </Form>
        ) : isLoading ? (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-16 w-full rounded-2xl" />
            <Skeleton className="h-16 w-full rounded-2xl" />
          </div>
        ) : isError ? (
          <p className="text-sm/5 font-medium text-label-tertiary">
            Couldn&apos;t load the decals. Close this and try again.
          </p>
        ) : !decals || decals.length === 0 ? (
          <p className="text-sm/5 font-medium text-label-tertiary">
            No decals recorded for this truck yet.
            {canUpdate
              ? " Add the year the truck runs on — or next year's once you order them."
              : null}
          </p>
        ) : (
          <ul className="divide-y divide-line rounded-2xl border border-line">
            {decals.map((decal) => (
              <DecalRow
                key={decal.uuid}
                decal={decal}
                canUpdate={canUpdate}
                onEdit={() => startEdit(decal)}
                onDelete={() => setDeleting(decal)}
              />
            ))}
          </ul>
        )}
      </FormModal>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(next) => {
          if (!next) setDeleting(null);
        }}
        title={deleting ? `Delete the ${deleting.year} decals?` : "Delete the decals?"}
        description="The record is removed from this truck. The compliance card counts the year as missing again."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={remove.isPending}
        onConfirm={confirmDelete}
      />
    </>
  );
}
