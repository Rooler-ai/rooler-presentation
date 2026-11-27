import { useId } from "react";

import type { OptionRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { RadioGroupItem } from "@/shared/ui/components/radio-group";

/**
 * One "What you're asking for" radio card (Figma 6287:104435): the 20px radio,
 * the option's name (16px) and its group chip (Remove / Correct / …), then —
 * indented under the name — the description and `{needs} · decided by {who}`,
 * or why it isn't available. What it would save (not in the frame) stays on
 * the right of the name row. Render inside the dialog's `RadioGroup`.
 */
export function DisputeOptionCard({ option, checked }: { option: OptionRead; checked: boolean }) {
  const id = useId();
  const disabled = !option.available;
  const saves = (option.saves_points ?? 0) > 0;
  const meta = disabled
    ? option.unavailable_reason
    : [option.needs, option.decided_by ? `decided by ${option.decided_by}` : null]
        .filter(Boolean)
        .join(" · ");

  return (
    // The radio in a 20px column; the name row and the lines under it share the
    // second, so the lines sit indented under the name (the frame's 32px) and a
    // narrow modal wraps the name row instead of cutting the name short.
    <label
      htmlFor={id}
      className={cn(
        "grid grid-cols-[20px_minmax(0,1fr)] gap-x-3 gap-y-1 rounded-xl border bg-surface-card px-3 py-2",
        checked ? "border-primary" : "border-line",
        disabled ? "cursor-not-allowed opacity-55" : "cursor-pointer hover:border-primary/60",
      )}
    >
      <RadioGroupItem
        id={id}
        value={option.kind}
        disabled={disabled}
        className="mt-0.5 size-5 border-[1.5px] border-label-quaternary shadow-none"
      />
      <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-base/6 font-semibold text-label">{option.label}</span>
        <span className="flex h-6 shrink-0 items-center rounded-[14px] bg-surface px-3 text-xs/[18px] font-medium text-label-secondary">
          {option.group}
        </span>
        <span
          className={cn(
            "ml-auto text-right text-xs/4 font-medium",
            disabled ? "text-label-tertiary" : saves ? "text-accent-green" : "text-label-secondary",
          )}
        >
          {disabled ? "Not available" : option.saves_label}
        </span>
      </span>
      <span className="col-start-2 flex min-w-0 flex-col text-sm/5 font-medium">
        <span className="text-label-secondary">{option.description}</span>
        {meta ? <span className="text-label-tertiary">{meta}</span> : null}
      </span>
    </label>
  );
}
