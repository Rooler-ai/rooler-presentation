import type { ComponentProps } from "react";

import { cn } from "@/shared/lib/cn";
import { IconTag03 } from "@/shared/ui/icons";

/* A label is free text with no colour of its own. Hashing its text gives it a
   steady one, so "billing" wears the same border on every record and every
   screen (the design mixes blue, green and orange, Figma 4890:66572). */
const LABEL_BORDERS = [
  "border-accent-blue",
  "border-accent-green",
  "border-accent-orange",
  "border-accent-violet",
] as const;

/* Labels Rooler itself puts on a record, in the colour that says what they
   mean — `escalated` (a department card nobody took, or overdue) in red. Labels
   are stored lower-cased and trimmed. */
const RESERVED_LABEL_BORDERS: Readonly<Record<string, string>> = {
  escalated: "border-accent-red",
};

/** The border colour class a label always gets. */
export function labelBorderClass(label: string): string {
  const reserved = RESERVED_LABEL_BORDERS[label.trim().toLowerCase()];
  if (reserved) return reserved;
  let hash = 0;
  for (const char of label) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return LABEL_BORDERS[Math.abs(hash) % LABEL_BORDERS.length]!;
}

/**
 * One label by name, in its own steady colour (Figma 4890:66572). `md` in a
 * dialog's Tags row, `sm` (24px, one line) on a board card.
 */
export function LabelTag({
  label,
  size = "md",
  className,
}: {
  label: string;
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <span
      title={size === "sm" ? label : undefined}
      className={cn(
        "rounded-lg border text-xs font-medium text-label",
        size === "sm" ? "flex h-6 max-w-full min-w-0 items-center px-1.5" : "px-2 py-1",
        labelBorderClass(label),
        className,
      )}
    >
      {size === "sm" ? <span className="truncate">{label}</span> : label}
    </span>
  );
}

/**
 * The task's label count (Figma 4890:68544, the load page's Tasks board; the company task board wears it too) — just the tag when it has none. A
 * button, so it can be the labels picker's trigger (which hands it its props);
 * `disabled` on a read-only board. Pair it with `LabelsPicker`. `sm` on a card, `md` in the create form
 * (Figma 4890:67252).
 */
export function LabelsChip({
  labels,
  size = "sm",
  className,
  ...props
}: { labels: string[] | undefined; size?: "sm" | "md" } & ComponentProps<"button">) {
  const count = labels?.length ?? 0;
  const names = count ? labels?.join(", ") : "No labels";
  return (
    <button
      type="button"
      title={names}
      aria-label={`Labels: ${names}`}
      className={cn(
        "flex shrink-0 cursor-pointer items-center justify-center gap-1 border border-primary-disabled text-sm font-medium text-primary tabular-nums hover:bg-primary-disabled-light/40 disabled:cursor-default disabled:hover:bg-transparent data-[state=open]:bg-primary-disabled-light/40",
        size === "sm" ? "h-6 rounded-lg" : "h-8 rounded-[10px]",
        count ? (size === "sm" ? "px-1.5" : "px-2") : size === "sm" ? "w-6" : "w-8",
        className,
      )}
      {...props}
    >
      <IconTag03 className="size-4" aria-hidden />
      {count ? count : null}
    </button>
  );
}
