"use client";

import { useRef } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { useFormState, type UseFormReturn } from "react-hook-form";

import { useIsMobile } from "@/shared/hooks/use-mobile";
import { cn } from "@/shared/lib/cn";
import { US_STATE_OPTIONS } from "@/shared/lib/us-state-options";
import {
  EditDateField,
  EditFieldRow,
  EditTextField,
  FloatingLabel,
  floatingFieldFloatedPadding,
  floatingFieldSelectClassName,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Spinner } from "@/shared/ui/components/spinner";
import { ResponsiveDetailShell } from "@/shared/ui/detail-shell";

import type { CompanyFactorRead } from "@/shared/api/generated/models";

import type { CompanyFactorFormValues } from "../lib/company-factor-form.schema";
import { FactorImageWell } from "./factor-image-well";

/** Radix Select rejects an empty item value, so "no provider" gets a sentinel. */
const NONE_PROVIDER = "__none__";

/** Files picked in the drawer; uploaded by the section once the row exists. */
export type PendingFactorImages = { stamp: File | null; logo: File | null };

export const EMPTY_PENDING_FACTOR_IMAGES: PendingFactorImages = { stamp: null, logo: null };

export type CompanyFactorFormDrawerProps = {
  open: boolean;
  form: UseFormReturn<CompanyFactorFormValues>;
  editing: CompanyFactorRead | null;
  isSaving: boolean;
  providerOptions: readonly { uuid: string; label: string }[];
  providerSelectDisabled: boolean;
  images: PendingFactorImages;
  onImagesChange: (next: PendingFactorImages) => void;
  /** Trash on an already-uploaded image (edit only) — the section confirms and deletes. */
  onRemoveExisting?: (kind: keyof PendingFactorImages) => void;
  onSubmit: () => void;
  onCancel: () => void;
};

/** "Contract Details" — a 16px title with a rule running to the edge (Figma 3874:81222). */
const SectionHeading = ({ children }: { children: string }) => (
  <div className="flex items-center gap-3">
    <h3 className="shrink-0 text-base/5 font-semibold text-label">{children}</h3>
    <hr className="flex-1 border-line" />
  </div>
);

/**
 * Add / Edit factor as a right-hand drawer (Figma 3868:80993): the 440px
 * design-refresh panel — 54px header with a text "Close", float-label fields,
 * a "Contract Details" block with the Stamp / Logo wells, a Cancel / Save
 * footer. Replaces the former centred dialog.
 *
 * The API has no country, email, phone or fax on a factor, so those Figma rows
 * are not rendered. The Stamp / Logo wells pick files — the section uploads
 * them after the row is created or updated — and, while editing, show the
 * stored image with the same hover trash as the card (Figma 3868:80610).
 */
export const CompanyFactorFormDrawer = ({
  open,
  form,
  editing,
  isSaving,
  providerOptions,
  providerSelectDisabled,
  images,
  onImagesChange,
  onRemoveExisting,
  onSubmit,
  onCancel,
}: CompanyFactorFormDrawerProps) => {
  const isMobile = useIsMobile();
  const stampInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const factorName = form.watch("name").trim() || "factor";
  // An untouched drawer closes on an outside click like any panel; one with
  // edits or a picked image only closes through Close / Cancel / Save.
  const { isDirty } = useFormState({ control: form.control });
  const hasChanges = isDirty || Boolean(images.stamp) || Boolean(images.logo);

  const handleFileChange =
    (kind: keyof PendingFactorImages) => (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0] ?? null;
      event.target.value = "";
      if (file) onImagesChange({ ...images, [kind]: file });
    };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit();
  };

  const close = () => {
    if (isSaving) return;
    onCancel();
  };

  /** A picked file is dropped locally; a stored image goes through the section's confirm. */
  const removeHandler = (kind: keyof PendingFactorImages, storedUrl: string | null | undefined) => {
    if (images[kind]) return () => onImagesChange({ ...images, [kind]: null });
    if (storedUrl && onRemoveExisting) return () => onRemoveExisting(kind);
    return undefined;
  };

  return (
    <ResponsiveDetailShell
      isMobile={isMobile}
      open={open}
      onCloseAction={close}
      sheetAriaTitle={editing ? "Edit factor" : "Add factor"}
      sheetClassName="!w-full bg-surface p-0 sm:!max-w-[440px]"
      sheetBodyClassName="flex h-full flex-col"
      sheetShowClose={false}
      sheetOverlay
      dismissOnOutsideClick={!hasChanges}
      drawerBodyClassName="px-0"
    >
      <div className="flex h-[54px] shrink-0 items-center justify-between border-b border-line px-4">
        <h2 className="text-xl/8 font-medium text-label">
          {editing ? "Edit Factor" : "Add Factor"}
        </h2>
        <button
          type="button"
          onClick={close}
          disabled={isSaving}
          className="cursor-pointer text-base font-medium text-status-red hover:opacity-80 disabled:opacity-50"
        >
          Close
        </button>
      </div>

      <Form {...form}>
        <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
            <div className="flex flex-col gap-2">
              <FormField
                control={form.control}
                name="provider_uuid"
                render={({ field }) => (
                  <FormItem className="group relative min-w-0">
                    <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false}>
                      Contract With
                    </FloatingLabel>
                    <Select
                      disabled={isSaving || providerSelectDisabled}
                      value={field.value === "" ? NONE_PROVIDER : field.value}
                      onValueChange={(v) => field.onChange(v === NONE_PROVIDER ? "" : v)}
                    >
                      <FormControl>
                        <SelectTrigger
                          aria-label="Contract with"
                          className={cn(
                            floatingFieldSelectClassName,
                            field.value && floatingFieldFloatedPadding,
                            // The "None" sentinel is a value to Radix but not to the
                            // user — hide it so the label sits alone in the field.
                            !field.value && "[&>span]:invisible",
                          )}
                        >
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value={NONE_PROVIDER}>None</SelectItem>
                        {providerOptions.map((p) => (
                          <SelectItem key={p.uuid} value={p.uuid}>
                            {p.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <EditTextField
                control={form.control}
                name="name"
                label="Factor name"
                required
                disabled={isSaving}
              />
              <EditTextField
                control={form.control}
                name="street1"
                label="Address Line 1"
                disabled={isSaving}
              />
              <EditTextField
                control={form.control}
                name="street2"
                label="Address 2"
                disabled={isSaving}
              />
              <EditTextField control={form.control} name="city" label="City" disabled={isSaving} />
              <EditFieldRow className="gap-2">
                <FormField
                  control={form.control}
                  name="state"
                  render={({ field }) => (
                    <FormItem className="group relative min-w-0 flex-1">
                      <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false}>
                        State
                      </FloatingLabel>
                      {/* A picker, not free text — the backend keeps a 2-letter code. */}
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                        disabled={isSaving}
                      >
                        <FormControl>
                          <SelectTrigger
                            aria-label="State"
                            className={cn(
                              floatingFieldSelectClassName,
                              field.value && floatingFieldFloatedPadding,
                            )}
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
                <EditTextField
                  control={form.control}
                  name="zip"
                  label="ZIP Code"
                  inputMode="numeric"
                  disabled={isSaving}
                />
              </EditFieldRow>
            </div>

            <div className="flex flex-col gap-2">
              <SectionHeading>Contract Details</SectionHeading>
              <EditFieldRow className="gap-2">
                <EditTextField
                  control={form.control}
                  name="fee"
                  label="Factoring Rate (%)"
                  inputMode="decimal"
                  disabled={isSaving}
                />
                <EditDateField
                  control={form.control}
                  name="contract_expiry_date"
                  label="Contract Expiration"
                  disabled={isSaving}
                />
              </EditFieldRow>
              <div className="flex h-[130px] gap-2">
                <FactorImageWell
                  label="Stamp"
                  url={editing?.stamp_url}
                  file={images.stamp}
                  factorName={factorName}
                  disabled={isSaving}
                  onPick={() => stampInputRef.current?.click()}
                  onRemove={removeHandler("stamp", editing?.stamp_url)}
                  className="min-w-0 flex-1"
                  frameClassName="w-full flex-1"
                />
                <FactorImageWell
                  label="Logo"
                  url={editing?.logo_url}
                  file={images.logo}
                  factorName={factorName}
                  disabled={isSaving}
                  onPick={() => logoInputRef.current?.click()}
                  onRemove={removeHandler("logo", editing?.logo_url)}
                  className="min-w-0 flex-1"
                  frameClassName="w-full flex-1"
                />
              </div>
              <input
                ref={stampInputRef}
                type="file"
                accept="image/jpeg,image/png"
                className="hidden"
                aria-hidden
                tabIndex={-1}
                onChange={handleFileChange("stamp")}
              />
              <input
                ref={logoInputRef}
                type="file"
                accept="image/jpeg,image/png"
                className="hidden"
                aria-hidden
                tabIndex={-1}
                onChange={handleFileChange("logo")}
              />
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-line px-4 py-3">
            <Button
              type="button"
              variant="outline"
              onClick={close}
              disabled={isSaving}
              className="h-9 w-[100px] rounded-xl border-line shadow-none"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSaving}
              className="h-9 w-[100px] rounded-xl shadow-none"
            >
              {isSaving ? <Spinner /> : "Save"}
            </Button>
          </div>
        </form>
      </Form>
    </ResponsiveDetailShell>
  );
};
