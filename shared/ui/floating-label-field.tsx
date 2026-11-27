"use client";

import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { FormLabel } from "@/shared/ui/components/form";

/**
 * 50px input of the Figma float-label field (512:23422 / 1083:63139).
 *
 * The white fill is part of the field: `Input` and `SelectTrigger` default to
 * `bg-transparent`, so on the grey card these forms sit on (wizard steps, the
 * inspection modal) they would show the card through while their date and
 * entity siblings — built on an outline `Button` — stayed white.
 */
export const floatingFieldInputClassName =
  "h-[50px] rounded-xl border-line bg-surface px-3 pt-[22px] pb-2 text-sm font-medium text-label shadow-none";

/**
 * Same field as a select trigger — the value stays vertically centered until it
 * floats. `whitespace-nowrap`: the value slot is a flex box, so the base
 * trigger's `line-clamp-1` never applies and a long label ("Company Percentage")
 * would wrap onto a second line inside the fixed 50px frame.
 */
export const floatingFieldSelectClassName =
  "h-[50px] w-full rounded-xl border-line bg-surface px-3 text-sm font-medium text-label shadow-none whitespace-nowrap [&_svg]:size-5";

/**
 * Same field as a multi-select: it starts at 50px and grows with its chips. The
 * inner input's own padding is dropped so its text lines up with the label, and
 * the right inset keeps the clear-all button clear of the content.
 */
export const floatingFieldMultiClassName =
  "flex min-h-[50px] w-full items-center rounded-xl border-line bg-surface pr-9 pl-3 text-sm font-medium text-label shadow-none [&_input]:px-0";

/** Padding the trigger picks up once its label has floated to the top. */
export const floatingFieldFloatedPadding = "pt-[22px] pb-2";

export interface FloatingLabelProps {
  /**
   * With `standalone`: the id of the control it names. The label is then a real
   * `<label for>`, so the control has an accessible name (a screen reader, a test).
   */
  htmlFor?: string;
  /** The field holds a value — the label sits shrunk at the top. */
  floated: boolean;
  /** Selects don't take typed input — their label floats only once a value is picked. */
  floatOnFocus?: boolean;
  /**
   * Label a control that is NOT bound to a `FormField` (a read-only value shown
   * in the same 50px frame). `FormLabel` throws outside that context, so the
   * standalone variant renders a plain span instead.
   */
  standalone?: boolean;
  /**
   * The control draws an icon at its right edge (select chevron, calendar,
   * clock) — the label stops short of it instead of running under it.
   */
  trailingIcon?: boolean;
  children: ReactNode;
}

/**
 * Resting geometry, expressed as one transform of the *floated* box so the
 * label never changes size or position in layout.
 *
 * `1.1667` = 14 / 12: the resting label reads at 14px while its box stays the
 * 12px one. `10.5px` drops it from the floated top to the field's midline —
 * 25 − 4 − (18 × 1.1667) / 2.
 */
const RESTING_TRANSFORM = "translate-y-[10.5px] scale-[1.1667]";
const FLOATED_TRANSFORM = "translate-y-0 scale-100";
/** Same as {@link FLOATED_TRANSFORM}, spelled out — Tailwind only sees literal classes. */
const FLOATED_TRANSFORM_ON_FOCUS = "group-focus-within:translate-y-0 group-focus-within:scale-100";

/**
 * Figma float-label field: the 14px label sits centered in the empty 50px field
 * and shrinks to 12px at the top on focus/fill. Render it as the first child of
 * a `relative group` FormItem, above the input it labels.
 *
 * The label is anchored at the *floated* spot and transformed down into the
 * field's middle when resting, so only `transform` animates. Animating `top`,
 * a percentage `translate`, `font-size` and `line-height` together (the earlier
 * approach) resized the label's own box mid-flight while the percentage
 * translate resolved against that changing height, and the text visibly
 * stuttered — worst on a select, whose label moves on value change with no
 * focus step to cover it. A composited transform touches no layout, so a
 * `FormMessage` appearing under the field cannot shift it either.
 */
/**
 * The label stays on one line inside the field's 12px insets and ends in "…"
 * when it doesn't fit — unbounded, a long one ("Attach RC on dispatch") wrapped
 * onto the value. The resting width is divided by the resting scale, since the
 * transform enlarges the text past its box.
 */
const FLOATED_MAX_WIDTH = "max-w-[calc(100%-1.5rem)]";
const RESTING_MAX_WIDTH = "max-w-[calc((100%-1.5rem)/1.1667)]";
/** Same as {@link FLOATED_MAX_WIDTH}, spelled out — Tailwind only sees literal classes. */
const FLOATED_MAX_WIDTH_ON_FOCUS = "group-focus-within:max-w-[calc(100%-1.5rem)]";
/**
 * With a trailing icon a further 1.75rem stays free: the 20px icon plus the
 * trigger's 8px gap before it.
 */
const FLOATED_MAX_WIDTH_ICON = "max-w-[calc(100%-3.25rem)]";
const RESTING_MAX_WIDTH_ICON = "max-w-[calc((100%-3.25rem)/1.1667)]";
const FLOATED_MAX_WIDTH_ICON_ON_FOCUS = "group-focus-within:max-w-[calc(100%-3.25rem)]";

export function FloatingLabel({
  floated,
  floatOnFocus = true,
  standalone = false,
  trailingIcon = false,
  htmlFor,
  children,
}: FloatingLabelProps) {
  const floatedMaxWidth = trailingIcon ? FLOATED_MAX_WIDTH_ICON : FLOATED_MAX_WIDTH;
  const restingMaxWidth = trailingIcon ? RESTING_MAX_WIDTH_ICON : RESTING_MAX_WIDTH;
  const focusMaxWidth = trailingIcon ? FLOATED_MAX_WIDTH_ICON_ON_FOCUS : FLOATED_MAX_WIDTH_ON_FOCUS;

  const className = cn(
    "pointer-events-none absolute top-1 left-3 z-10 origin-top-left truncate text-xs leading-[18px] font-medium text-label-secondary transition-transform duration-150",
    floated ? FLOATED_TRANSFORM : RESTING_TRANSFORM,
    floated ? floatedMaxWidth : restingMaxWidth,
    floatOnFocus && !floated && FLOATED_TRANSFORM_ON_FOCUS,
    floatOnFocus && !floated && focusMaxWidth,
  );

  if (standalone) {
    return htmlFor ? (
      <label htmlFor={htmlFor} className={className}>
        {children}
      </label>
    ) : (
      <span className={className}>{children}</span>
    );
  }

  return <FormLabel className={className}>{children}</FormLabel>;
}
