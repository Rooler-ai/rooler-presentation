"use client";

import { Tag, X } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { Badge } from "@/shared/ui/components/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { getTagBadgeStyle } from "../model/tag-colors";

interface TagBadgeProps {
  name: string;
  color?: string | null;
  description?: string | null;
  onRemove?: () => void;
  disabled?: boolean;
  className?: string;
}

/** Tag chip — shadcn Badge with a colored `Tag` icon and optional remove button. */
export function TagBadge({
  name,
  color,
  description,
  onRemove,
  disabled,
  className,
}: TagBadgeProps) {
  const badge = (
    <Badge
      variant="outline"
      style={getTagBadgeStyle(color)}
      className={cn("gap-1 border-transparent py-0.5 font-normal", className)}
    >
      <Tag className="size-3" aria-hidden="true" />
      <span className="truncate">{name}</span>
      {onRemove && (
        <button
          type="button"
          disabled={disabled}
          onClick={onRemove}
          aria-label={`Remove ${name}`}
          className="-mr-0.5 ml-0.5 rounded-sm opacity-70 transition-opacity hover:opacity-100 disabled:pointer-events-none disabled:opacity-40"
        >
          <X className="size-3" />
        </button>
      )}
    </Badge>
  );

  if (!description?.trim()) {
    return badge;
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>{badge}</TooltipTrigger>
      <TooltipContent>{description}</TooltipContent>
    </Tooltip>
  );
}
