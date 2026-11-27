"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

import { useUploadFiles } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { UploadDropzone } from "@/shared/ui";
import { IconUploadCloud01 } from "@/shared/ui/icons";

import { PEV_UPLOAD_ACCEPT } from "../model/pev-employer";

/** The red line under a field (role=alert so it is read out when it appears). */
export function PevFieldError({ id, message }: { id?: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-xs font-medium text-accent-red">
      {message}
    </p>
  );
}

/** A label above any control, with the hint and the error under it. */
export function PevField({
  label,
  htmlFor,
  hint,
  error,
  optional,
  className,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: ReactNode;
  error?: string;
  optional?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-sm font-medium text-label-secondary">
        {label}
        {optional ? <span className="text-label-tertiary"> (optional)</span> : null}
      </label>
      {children}
      <PevFieldError message={error} />
      {hint ? <p className="text-xs font-medium text-label-tertiary">{hint}</p> : null}
    </div>
  );
}

/**
 * A question answered by one pill (yes / no, the agency). Same pills as the
 * application's choice fields: 44px tap targets, the picked one tinted.
 */
export function PevChoiceField<T extends string>({
  label,
  description,
  options,
  value,
  onChange,
  error,
  disabled,
}: {
  label: ReactNode;
  description?: ReactNode;
  options: { value: T; label: string }[];
  value: T | "";
  onChange: (value: T) => void;
  error?: string;
  disabled?: boolean;
}) {
  const labelId = useId();
  return (
    <div
      role="radiogroup"
      aria-labelledby={labelId}
      aria-invalid={Boolean(error) || undefined}
      className={cn(
        "flex flex-col gap-2 rounded-2xl border border-line bg-surface-card p-3",
        error && "border-accent-red",
      )}
    >
      <div className="flex flex-col gap-0.5">
        <span id={labelId} className="text-sm font-semibold text-label">
          {label}
        </span>
        {description ? (
          <span className="text-sm font-medium text-label-tertiary">{description}</span>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const on = value === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={disabled}
              onClick={() => onChange(option.value)}
              className={cn(
                "min-h-11 min-w-16 rounded-full border px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 md:min-h-10",
                on
                  ? "border-primary bg-primary/10 text-label"
                  : "border-line bg-surface text-label-secondary hover:bg-surface-secondary",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
      <PevFieldError message={error} />
    </div>
  );
}

export const YES_NO_OPTIONS: { value: "yes" | "no"; label: string }[] = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

/**
 * One file kept on the form until submit (it goes up with the answer, not on
 * its own): PDF, JPG or PNG within the backend's size limit. The zone lists the
 * pick and its remove button; a new pick replaces it.
 */
export function PevFileField({
  label,
  caption,
  maxMb,
  value,
  onChange,
  error,
  disabled,
}: {
  label: string;
  caption: string;
  maxMb: number;
  value: File | null;
  onChange: (file: File | null) => void;
  error?: string;
  disabled?: boolean;
}) {
  const files = useUploadFiles({
    multiple: false,
    maxSize: maxMb * 1024 * 1024,
    accept: PEV_UPLOAD_ACCEPT.join(","),
  });
  const picked = files.state.files[0]?.file;
  const file = picked instanceof File ? picked : null;
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });

  // Report the pick from an effect — `onFilesChange` runs inside a state updater.
  useEffect(() => {
    if (file !== value) onChangeRef.current(file);
    // `value` is only compared, never followed: the zone owns the pick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  return (
    <div className="flex flex-col gap-1.5">
      <UploadDropzone
        files={files}
        title={label}
        caption={caption}
        captionClassName="text-label-tertiary"
        icon={<IconUploadCloud01 className="mb-1 size-6 text-label-tertiary" />}
        disabled={disabled}
        zoneClassName={cn("h-auto min-h-32 px-4 py-6 text-center", error && "border-accent-red")}
      />
      <PevFieldError message={error} />
    </div>
  );
}
