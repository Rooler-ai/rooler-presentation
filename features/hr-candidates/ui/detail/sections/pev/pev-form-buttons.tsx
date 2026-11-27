import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

const FORM_BUTTON_CLASS =
  "flex h-9 items-center justify-center rounded-xl border border-line bg-surface px-3 text-sm/5 font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-primary";

/**
 * An employer form's submit (Figma 5602:84302 / 5602:84121): primary text on
 * the outline button; while saving it says so and stays focusable, inert.
 */
export function PevFormSubmit({
  pending,
  pendingLabel,
  className,
  children,
}: {
  pending: boolean;
  pendingLabel: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="submit"
      aria-disabled={pending || undefined}
      aria-busy={pending || undefined}
      onClick={pending ? (event) => event.preventDefault() : undefined}
      className={cn(
        FORM_BUTTON_CLASS,
        "text-primary",
        pending ? "cursor-default opacity-50" : "cursor-pointer hover:bg-surface-secondary",
        className,
      )}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}

/** The form's way out — Cancel, Keep trying — in the label colour. */
export function PevFormDismiss({
  onClick,
  className,
  children,
}: {
  onClick: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        FORM_BUTTON_CLASS,
        "cursor-pointer text-label hover:bg-surface-secondary",
        className,
      )}
    >
      {children}
    </button>
  );
}
