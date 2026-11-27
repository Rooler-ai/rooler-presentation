"use client";

import type { MouseEvent, ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";

/** The one hint every not-yet-wired action on this page carries. */
export const PENDING_BACKEND_HINT = "Available once the backend supports it";

/** The control stays a real, focusable button so hover and focus open the tooltip; the click goes nowhere. */
const swallow = (event: MouseEvent) => event.preventDefault();

/** `aria-disabled`, not `disabled`: a disabled control takes no pointer or focus, so it could carry no hint. */
const PENDING_CLASS =
  "cursor-default opacity-50 outline-none focus-visible:ring-2 focus-visible:ring-primary";

/**
 * An action the design draws but the backend cannot serve yet (the B-items in
 * docs/tasks/candidate-detail-redesign.md): drawn to the frame, inert, with
 * the hint in a tooltip on hover and on focus. 36px, 12px radius — the step
 * bodies' geometry; the header and the duplicates rows pass `rounded-[10px]`.
 */
export const PendingBackendButton = ({
  variant = "default",
  className,
  children,
}: {
  variant?: "default" | "outline";
  className?: string;
  children: ReactNode;
}) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <Button
        variant={variant}
        aria-disabled
        onClick={swallow}
        className={cn(
          "h-9 gap-1.5 rounded-xl px-3",
          PENDING_CLASS,
          // No hover tint on an inert control.
          variant === "outline" ? "hover:bg-surface" : "hover:bg-primary",
          className,
        )}
      >
        {children}
      </Button>
    </TooltipTrigger>
    <TooltipContent>{PENDING_BACKEND_HINT}</TooltipContent>
  </Tooltip>
);

/**
 * A text action — the red underlined request of a screening card, or the
 * link-blue "View source report" of an AI review — same backend wait.
 */
export const PendingBackendTextButton = ({
  tone = "danger",
  children,
}: {
  tone?: "danger" | "link";
  children: ReactNode;
}) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <button
        type="button"
        aria-disabled
        onClick={swallow}
        className={cn(
          "self-start rounded-sm text-sm/5 font-medium",
          tone === "danger" ? "text-accent-red underline" : "text-primary",
          PENDING_CLASS,
        )}
      >
        {children}
      </button>
    </TooltipTrigger>
    <TooltipContent>{PENDING_BACKEND_HINT}</TooltipContent>
  </Tooltip>
);
