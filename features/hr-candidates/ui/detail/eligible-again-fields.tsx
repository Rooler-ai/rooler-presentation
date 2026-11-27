"use client";

import { useId } from "react";
import { Controller, type Control } from "react-hook-form";

import type { ArchivePreviewRead } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import { EditDateField } from "@/shared/ui";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Label } from "@/shared/ui/components/label";
import { Skeleton } from "@/shared/ui/components/skeleton";

import type { ArchiveCaseInput } from "../../lib/archive-case.schema";
import { CLEARINGHOUSE_QUERY_NOTE, previewDateKind, tomorrowIsoDate } from "../../lib/resurface";

export interface EligibleAgainFieldsProps {
  control: Control<ArchiveCaseInput>;
  /** The reason picked in the dialog ("" = none yet). */
  reason: string;
  /** The preview for this viewer (`previewForViewer`): masked for a drug-test reason without the permission. */
  preview: (ArchivePreviewRead & { masked: boolean }) | undefined;
  isLoading: boolean;
  isError: boolean;
  /** "Don't resurface" is ticked — the date controls hide. */
  resurfaceOff: boolean;
  disabled?: boolean;
}

/**
 * The archive dialog's "when do they come back" block, under the reason
 * picker (`GET /hr/candidates/{uuid}/archive-preview`): the computed
 * eligible-again date (a check-in date for a Clearinghouse / drug-test reason)
 * and why, another date (after today) or "Don't resurface". A reason that
 * never resurfaces (Duplicate, Do not rehire) shows no controls. A failed
 * preview doesn't block the archive — the backend sets the date anyway.
 */
export function EligibleAgainFields({
  control,
  reason,
  preview,
  isLoading,
  isError,
  resurfaceOff,
  disabled,
}: EligibleAgainFieldsProps) {
  const checkboxId = useId();
  if (!reason) return null;

  const current = preview?.reason === reason ? preview : undefined;
  if (!current) {
    if (isError) {
      return (
        <p className="text-xs/4 font-medium text-label-tertiary">
          The eligible-again date is set when you archive.
        </p>
      );
    }
    return isLoading ? <Skeleton className="h-10 w-full rounded-xl" /> : null;
  }

  const kind = previewDateKind(current);
  if (kind === "never") {
    return (
      <p className="text-xs/4 font-medium text-label-secondary">
        Never comes back as Eligible again.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-line bg-surface-secondary p-2.5">
      <div className="flex flex-col gap-0.5">
        <p className="text-sm/5 font-medium text-label">
          {resurfaceOff
            ? "Won't come back as Eligible again."
            : kind === "off"
              ? "Won't come back as Eligible again — your company's setting for this reason."
              : kind === "check_in"
                ? `Check in on ${formatDate(current.eligible_again_on)}`
                : `Eligible again on ${formatDate(current.eligible_again_on)}`}
        </p>
        {!resurfaceOff && kind !== "off" && current.eligible_again_because ? (
          <p className="text-xs/4 font-medium text-label-secondary">
            {current.eligible_again_because}
          </p>
        ) : null}
        {kind === "check_in" && !current.masked ? (
          <p className="text-xs/4 font-medium text-label-secondary">{CLEARINGHOUSE_QUERY_NOTE}</p>
        ) : null}
      </div>
      {kind !== "off" && !resurfaceOff ? (
        <EditDateField
          control={control}
          name="eligibleAgainOn"
          label="Another date"
          min={tomorrowIsoDate()}
          disabled={disabled}
        />
      ) : null}
      {kind !== "off" ? (
        <Controller
          control={control}
          name="resurface"
          render={({ field }) => (
            <div className="flex items-center gap-2">
              <Checkbox
                id={checkboxId}
                checked={field.value === false}
                onCheckedChange={(checked) => field.onChange(checked !== true)}
                disabled={disabled}
              />
              <Label htmlFor={checkboxId} className="text-sm font-medium text-label">
                Don&apos;t resurface
              </Label>
            </div>
          )}
        />
      ) : null}
    </div>
  );
}
