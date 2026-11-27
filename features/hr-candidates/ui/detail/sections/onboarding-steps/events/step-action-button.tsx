"use client";

import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";

/**
 * A live step-body action — the geometry of `PendingBackendButton` (36px,
 * 12px radius, 16px icon, 6px gap; Figma 5402:98666) on a real button. The
 * first action of a row is the primary one, the rest outline.
 */
export const StepActionButton = ({
  variant = "outline",
  className,
  disabled,
  onClick,
  children,
}: {
  variant?: "default" | "outline";
  className?: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) => (
  <Button
    type="button"
    variant={variant}
    disabled={disabled}
    onClick={onClick}
    className={cn("h-9 gap-1.5 rounded-xl px-3 [&_svg]:size-4", className)}
  >
    {children}
  </Button>
);
