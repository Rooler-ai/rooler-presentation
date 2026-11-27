"use client";

import { Filter } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { ButtonsGroupItem } from "@/shared/ui/buttons-group";
import { IconFilterFunnel01 } from "@/shared/ui/icons";
import type { QueryConfig } from "../model/types";

export interface QueryFilterButtonProps {
  config?: QueryConfig;
  isLoading?: boolean;
  /** Число активных фильтров — рисуется бейджем. */
  activeCount: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Override the default 32px square (the design-refresh `bar` toolbar uses 36px). */
  className?: string;
  /** Render as a `ButtonsGroupItem` cell — for toolbars that fold import /
   *  export / filter into one segmented group (Figma 3853:77250). */
  grouped?: boolean;
}

/**
 * Тумблер «Filter» для тулбара (рядом с поиском). Управляет раскрытием панели
 * (`QueryFilterPanel`); состояние `open` держит родитель.
 */
export function QueryFilterButton({
  config,
  isLoading,
  activeCount,
  open,
  onOpenChange,
  className,
  grouped = false,
}: QueryFilterButtonProps) {
  const hasFields = Object.keys(config?.filterable ?? {}).length > 0;

  const badge =
    activeCount > 0 ? (
      <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] font-medium text-primary-foreground">
        {activeCount}
      </span>
    ) : null;

  if (grouped) {
    return (
      <ButtonsGroupItem
        aria-label="Filter"
        aria-expanded={open}
        className={cn("relative", open && "bg-surface-secondary", className)}
        disabled={isLoading || !hasFields}
        onClick={() => onOpenChange(!open)}
      >
        <IconFilterFunnel01 aria-hidden />
        {badge}
      </ButtonsGroupItem>
    );
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label="Filter"
      aria-expanded={open}
      className={cn("relative h-8 w-8 shrink-0 cursor-pointer", open && "bg-accent", className)}
      disabled={isLoading || !hasFields}
      onClick={() => onOpenChange(!open)}
    >
      <Filter size={16} />
      {badge}
    </Button>
  );
}
