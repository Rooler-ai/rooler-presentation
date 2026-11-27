"use client";

import { useId, useState, type ComponentType, type ReactNode } from "react";

import { SafetyPill, SafetyToneDot, safetyCardClassName, type SafetyTone } from "@/entities/safety";
import { cn } from "@/shared/lib/cn";
import { ConfirmDialog } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { IconTrash01 } from "@/shared/ui/icons";

/** "STAGE 6 · SETTLEMENT", "FINANCIALS": the kit's mono uppercase eyebrow. */
export { SafetySectionLabel as SectionLabel } from "@/entities/safety";

/** Sidebar `dl` row — the kit's. */
export { SafetyFactRow as DetailRow } from "@/entities/safety";

/** A page card (radius 12, card surface, line border). */
export function ClaimCard({
  children,
  className,
  as: Tag = "section",
  ...rest
}: {
  children: ReactNode;
  className?: string;
  as?: "section" | "div" | "nav";
} & React.HTMLAttributes<HTMLElement>) {
  return (
    <Tag className={cn(safetyCardClassName, className)} {...rest}>
      {children}
    </Tag>
  );
}

/** The claim page's 24px tinted pill, optionally with a 6px dot — the kit's `lg`. */
export function TonePill({
  tone,
  children,
  dot = false,
  className,
}: {
  tone: SafetyTone;
  children: ReactNode;
  dot?: boolean;
  className?: string;
}) {
  return (
    <SafetyPill size="lg" tone={tone} dot={dot} className={className}>
      {children}
    </SafetyPill>
  );
}

export function ToneDot({ tone, className }: { tone: SafetyTone; className?: string }) {
  return <SafetyToneDot tone={tone} className={cn("mt-1.5", className)} />;
}

/** A labelled form field: 13px secondary label above the control. */
export function Field({
  label,
  children,
  className,
  htmlFor,
}: {
  label: string;
  children: ReactNode;
  className?: string;
  htmlFor?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-[13px]/5 text-label-secondary">
        {label}
      </label>
      {children}
    </div>
  );
}

/** Inset input look (min-h 44, radius 8). */
export const inputClass = "min-h-11 rounded-lg border-line bg-surface-secondary text-sm";

/** The open form's error list (`role="alert"`, red, bulleted). */
export function FormErrors({ errors }: { errors: (string | null | undefined)[] }) {
  const list = [...new Set(errors.filter((e): e is string => Boolean(e)))];
  if (list.length === 0) return null;
  return (
    <ul role="alert" className="list-disc pl-5 text-[13px]/5 text-accent-red">
      {list.map((e) => (
        <li key={e}>{e}</li>
      ))}
    </ul>
  );
}

/** Radio chips (plan, outcome, decision): primary when selected. */
export function RadioChips<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T | "";
  onChange: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value)}
            className={cn(
              "min-h-10 rounded-lg border px-3 text-sm transition-colors",
              selected
                ? "border-primary bg-primary/10 text-primary"
                : "border-line bg-surface-tertiary text-label hover:bg-surface-secondary",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** Form footer: primary save + secondary Cancel. */
export function FormActions({
  saveLabel,
  onCancel,
  pending,
}: {
  saveLabel: string;
  onCancel: () => void;
  pending?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="submit" className="min-h-11" disabled={pending}>
        {saveLabel}
      </Button>
      <Button
        type="button"
        variant="outline"
        className="min-h-11"
        onClick={onCancel}
        disabled={pending}
      >
        Cancel
      </Button>
    </div>
  );
}

/** A file input for proof / release / document; the file is uploaded on save. */
export function FileInput({
  label,
  file,
  onChange,
}: {
  label: string;
  file: File | null;
  onChange: (file: File | null) => void;
}) {
  const id = useId();
  return (
    <Field label={label} htmlFor={id}>
      <input
        id={id}
        type="file"
        onChange={(e) => onChange(e.target.files?.[0] ?? null)}
        className="min-h-11 rounded-lg border border-line bg-surface-secondary px-3 py-2 text-sm text-label file:mr-3 file:rounded-md file:border-0 file:bg-surface-tertiary file:px-3 file:py-1 file:text-label"
      />
      {file ? <span className="sr-only">{file.name}</span> : null}
    </Field>
  );
}

/**
 * A trash button that asks first (every data-deleting action confirms). The
 * delete's failure — the legal-hold 409 included — is reported by `onConfirm`'s
 * mutation.
 */
export function RemoveAction({
  label,
  title,
  description,
  onConfirm,
  isPending,
}: {
  /** The button's accessible name, e.g. "Remove payment". */
  label: string;
  title: string;
  description?: ReactNode;
  onConfirm: (done: () => void) => void;
  isPending?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={label}
        title={label}
        className="text-label-secondary hover:text-accent-red"
        onClick={() => setOpen(true)}
      >
        <IconTrash01 />
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={title}
        description={description}
        confirmLabel="Remove"
        pendingLabel="Removing…"
        isPending={isPending}
        onConfirm={() => onConfirm(() => setOpen(false))}
      />
    </>
  );
}

/** A rail card's 20px header action (Details ✎, Insurance / Stakeholders +, Figma 5843:89785). */
export function RailHeaderButton({
  icon: Icon,
  label,
  onClick,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-primary outline-none hover:bg-surface-secondary focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Icon className="size-5" />
    </button>
  );
}

/** The rail's grey 16px-radius box — one insurance policy, one stakeholder (Figma 5847:89998). */
export const railBoxClass = "rounded-2xl border border-line bg-surface-card";

/** Link-style button (chevron "Back to …", "Add a person"). */
export const linkButtonClass =
  "inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary hover:underline";

/** A select over fixed options; the placeholder is the mockups' "Choose". */
export function ChoiceSelect({
  id,
  value,
  onChange,
  options,
  placeholder = "Choose",
  className,
  ariaLabel,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly { value: string; label: string }[];
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <Select value={value || undefined} onValueChange={onChange}>
      <SelectTrigger id={id} aria-label={ariaLabel} className={cn(inputClass, "w-full", className)}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
