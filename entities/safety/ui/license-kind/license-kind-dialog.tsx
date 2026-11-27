"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { Controller, useForm, type Resolver } from "react-hook-form";

import type { LicenseKindSet } from "@/shared/api/generated/models";
import { licenseKindFormSchema, type LicenseKindFormValues } from "@/shared/schemas";
import { FormModal, FormModalFooter } from "@/shared/ui";
import { RadioGroup, RadioGroupItem } from "@/shared/ui/components/radio-group";

import { useDriverLicenseKind } from "../../hooks/use-driver-license-kind";
import {
  LICENSE_KIND_LABELS,
  LICENSE_KIND_SOURCE_LABELS,
  licenseKindFormDefaults,
  licenseKindFormToBody,
  type LicenseKind,
  type LicenseKindSource,
} from "../../model/license-kind";

const KIND_HELP: Record<LicenseKind, string> = {
  cdl: "A commercial driver's license.",
  regular: "Not commercial, even if it's a Class A or B.",
};

const SOURCE_HELP: Record<LicenseKindSource, string> = {
  mvr: "The MVR shows the commercial status.",
  person: "Someone looked at the license.",
};

export interface LicenseKindDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The driver whose `GET …/license-kind` pre-fills the answer (recorded, else `suggested_kind`). */
  driverUuid: string;
  /** A line under the title (the compliance item's title · driver). */
  context?: ReactNode;
  isPending?: boolean;
  /** Runs the write; the dialog stays open until the caller closes it. */
  onSubmit: (body: LicenseKindSet) => void;
}

/**
 * "Is the license a CDL or a regular one?" (handoff safety 14 §0): the kind
 * and where the answer comes from. Pre-selects what's recorded, else the
 * backend's `suggested_kind` from the endorsements; never infers it from the
 * class. The write is the caller's: the compliance board runs its
 * `set_license_kind` command, the driver's license card `PUT …/license-kind`.
 */
export function LicenseKindDialog({
  open,
  onOpenChange,
  driverUuid,
  context,
  isPending = false,
  onSubmit,
}: LicenseKindDialogProps) {
  const formId = useId();
  const read = useDriverLicenseKind(open ? driverUuid : null);
  const form = useForm<LicenseKindFormValues>({
    resolver: zodResolver(licenseKindFormSchema) as unknown as Resolver<LicenseKindFormValues>,
    defaultValues: licenseKindFormDefaults(read.data),
  });

  // Pre-fill once the read lands (or on reopening), unless the person already picked.
  const filledFrom = useRef<unknown>(null);
  useEffect(() => {
    if (!open) {
      filledFrom.current = null;
      return;
    }
    if (filledFrom.current === read.data || form.formState.isDirty) return;
    filledFrom.current = read.data;
    form.reset(licenseKindFormDefaults(read.data));
  }, [open, read.data, form]);

  const submit = form.handleSubmit((values) => onSubmit(licenseKindFormToBody(values)));
  const suggested = !read.data?.license_kind && read.data?.suggested_kind === "cdl";

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!isPending) onOpenChange(next);
      }}
      title="Record the license kind"
      size="sm"
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => onOpenChange(false)}
          isPending={isPending}
        />
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-4">
        {context ? <p className="text-[13px] text-label-secondary">{context}</p> : null}

        <fieldset className="flex flex-col gap-2" disabled={isPending}>
          <legend className="mb-2 text-sm font-medium text-label">
            Is the license a CDL or a regular one?
          </legend>
          <Controller
            control={form.control}
            name="licenseKind"
            render={({ field, fieldState }) => (
              <>
                <RadioGroup
                  value={field.value}
                  onValueChange={field.onChange}
                  className="flex flex-col gap-3"
                >
                  {(["cdl", "regular"] as const).map((kind) => {
                    const id = `${formId}-kind-${kind}`;
                    return (
                      <div key={kind} className="flex items-start gap-2.5">
                        <RadioGroupItem id={id} value={kind} className="mt-0.5" />
                        <label htmlFor={id} className="flex flex-col gap-0.5">
                          <span className="text-sm text-label">{LICENSE_KIND_LABELS[kind]}</span>
                          <span className="text-xs text-label-secondary">{KIND_HELP[kind]}</span>
                        </label>
                      </div>
                    );
                  })}
                </RadioGroup>
                {fieldState.error?.message ? (
                  <p role="alert" className="text-xs text-accent-red">
                    {fieldState.error.message}
                  </p>
                ) : null}
              </>
            )}
          />
          {suggested ? (
            <p className="text-xs text-label-tertiary">
              The endorsements suggest a CDL. Confirm it from the license or the MVR.
            </p>
          ) : null}
        </fieldset>

        <fieldset className="flex flex-col gap-2" disabled={isPending}>
          <legend className="mb-2 text-sm font-medium text-label">
            Where does this come from?
          </legend>
          <Controller
            control={form.control}
            name="source"
            render={({ field }) => (
              <RadioGroup
                value={field.value}
                onValueChange={field.onChange}
                className="flex flex-col gap-3"
              >
                {(["mvr", "person"] as const).map((source) => {
                  const id = `${formId}-source-${source}`;
                  return (
                    <div key={source} className="flex items-start gap-2.5">
                      <RadioGroupItem id={id} value={source} className="mt-0.5" />
                      <label htmlFor={id} className="flex flex-col gap-0.5">
                        <span className="text-sm text-label">
                          {LICENSE_KIND_SOURCE_LABELS[source]}
                        </span>
                        <span className="text-xs text-label-secondary">{SOURCE_HELP[source]}</span>
                      </label>
                    </div>
                  );
                })}
              </RadioGroup>
            )}
          />
        </fieldset>
      </form>
    </FormModal>
  );
}
