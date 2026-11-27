"use client";

import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { Checkbox } from "@/shared/ui/components/checkbox";

// The step bodies' actions all wait on the backend — the shared buttons live
// one level up, beside the header's and the duplicates rows'.
export { PendingBackendButton, PendingBackendTextButton } from "../../pending-backend-button";

/**
 * One block of an expanded step body (Figma 5388:96837): inset 48px, so its
 * content lines up with the row's title, right of the 36px glyph.
 */
export const StepBodyBlock = ({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) => <div className={cn("flex flex-col px-12", className)}>{children}</div>;

/** The dashed rule between an expanded row's header and each of its blocks. */
export const StepBodyDivider = () => <div className="border-t border-dashed border-line" />;

/**
 * A channel toggle (Figma 5391:97609): a 36px chip, checkbox + label, the label
 * primary while ticked — the Text / Email picker of the Consents and application
 * bodies.
 */
export const ChannelChip = ({
  label,
  checked,
  disabled,
  onCheckedChange,
}: {
  label: string;
  checked: boolean;
  disabled: boolean;
  onCheckedChange: (checked: boolean) => void;
}) => (
  <label className="flex h-9 cursor-pointer items-center gap-[7px] rounded-xl border border-line bg-surface px-3 text-sm/5 font-medium">
    <Checkbox
      checked={checked}
      disabled={disabled}
      onCheckedChange={(next) => onCheckedChange(next === true)}
    />
    <span className={cn(checked ? "text-primary" : "text-label")}>{label}</span>
  </label>
);
