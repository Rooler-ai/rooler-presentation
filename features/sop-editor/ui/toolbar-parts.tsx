"use client";

import type { LucideIcon } from "lucide-react";
import type { ComponentType, ReactNode, SVGProps } from "react";

import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Separator } from "@/shared/ui/components/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";

export type ToolIcon = LucideIcon | ComponentType<SVGProps<SVGSVGElement>>;

export interface ToolButtonProps {
  label: string;
  icon: ToolIcon;
  active?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}

/** A 32px icon button with its name as the tooltip (the esign editor's toolbar look). */
export function ToolButton({ label, icon: Icon, active, disabled, onClick }: ToolButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={label}
          aria-pressed={active}
          disabled={disabled}
          onClick={onClick}
          className={cn("size-8 text-label-secondary", active && "bg-surface-secondary text-label")}
        >
          <Icon className="size-4" aria-hidden />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

export const ToolSeparator = () => <Separator orientation="vertical" className="mx-1 h-5" />;

/** A popover form's line under its field: the reason it can't be applied. */
export function ToolFieldError({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-xs text-accent-red">
      {children}
    </p>
  );
}
