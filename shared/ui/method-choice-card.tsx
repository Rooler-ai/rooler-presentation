"use client";

import * as React from "react";
import { Loader2, type LucideIcon } from "lucide-react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { cn } from "@/shared/lib/cn";

/**
 * One pickable method in a "how should this go out?" menu: icon, title with an
 * optional qualifier, a sentence of explanation, and the disabled / pending /
 * footer states such a menu needs. Lives in `shared/ui` because both AR posting
 * dialogs draw the same card — it carries no domain of its own.
 */
export interface MethodChoiceCardProps {
  title: string;
  sublabel?: string;
  description: string;
  icon: LucideIcon;
  disabled?: boolean;
  /** Shown on hover when `disabled` and not `pending` (e.g. integration not connected). */
  disabledTooltip?: string;
  /** Shows a spinner on the card while the direct action is in flight. */
  pending?: boolean;
  /** Rendered in the card footer row below icon + text (e.g. connect link). */
  footer?: React.ReactNode;
  className?: string;
  onClick?: () => void;
}

const cardShellClassName =
  "relative flex w-full flex-col rounded-lg border border-input bg-card p-4 text-left shadow-xs transition-colors";

const footerRowClassName = "pt-2 pl-8";

export function MethodChoiceCard({
  title,
  sublabel,
  description,
  icon: Icon,
  disabled = false,
  disabledTooltip,
  pending = false,
  footer,
  className,
  onClick,
}: MethodChoiceCardProps) {
  const isLocked = disabled || pending;
  const showDisabledTooltip = Boolean(disabledTooltip && disabled && !pending);
  const hasFooter = Boolean(footer);

  const shellClassName = cn(
    cardShellClassName,
    isLocked ? "border-dashed bg-muted/25" : "hover:border-primary/50 hover:bg-muted/30",
    className,
  );

  const mainContent = (
    <div className="flex w-full items-start gap-4">
      <Icon
        className={cn(
          "mt-0.5 h-4 w-4 shrink-0",
          isLocked ? "text-muted-foreground/45" : "text-muted-foreground",
        )}
        aria-hidden
      />
      <div className="min-w-0 flex-1 space-y-1.5">
        <p className="text-sm font-semibold leading-tight text-foreground">
          {title}
          {sublabel ? (
            <span className="font-normal text-muted-foreground"> ({sublabel})</span>
          ) : null}
        </p>
        <p className="text-sm leading-snug text-muted-foreground">{description}</p>
      </div>
    </div>
  );

  const footerRow = hasFooter ? <div className={footerRowClassName}>{footer}</div> : null;

  const pendingSpinner = pending ? (
    <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center">
      <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden />
      <span className="sr-only">Loading</span>
    </span>
  ) : null;

  const content = (
    <>
      {pendingSpinner}
      <div className={cn(isLocked && hasFooter && "pointer-events-none opacity-60")}>
        {mainContent}
      </div>
      {footerRow}
    </>
  );

  const card =
    isLocked && hasFooter ? (
      <div className={shellClassName}>{content}</div>
    ) : (
      <button
        type="button"
        disabled={isLocked}
        aria-disabled={isLocked}
        onClick={() => {
          if (isLocked) return;
          onClick?.();
        }}
        className={cn(
          shellClassName,
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          isLocked && "pointer-events-none cursor-not-allowed border-dashed bg-muted/25 opacity-60",
        )}
      >
        {content}
      </button>
    );

  if (!showDisabledTooltip) return card;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="flex h-full w-full cursor-not-allowed rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
          {card}
        </span>
      </TooltipTrigger>
      <TooltipContent side="top">{disabledTooltip}</TooltipContent>
    </Tooltip>
  );
}
