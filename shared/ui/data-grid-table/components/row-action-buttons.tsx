"use client";

import { Button } from "@/shared/ui/components/button";
import { cn } from "@/shared/lib/cn";

export interface RowAction {
  label: string;
  icon: React.ReactNode;
  onSelect: () => void;
  destructive?: boolean;
  disabled?: boolean;
}

/** Always-visible per-row icon buttons; meant for `DataGridTable`'s `renderRowActions`. */
export function RowActionButtons({ actions }: { actions: RowAction[] }) {
  return (
    <>
      {actions.map((action) => (
        <Button
          key={action.label}
          type="button"
          variant="ghost"
          size="icon"
          className={cn(
            "h-8 w-8 shrink-0 text-muted-foreground",
            action.destructive ? "hover:text-destructive" : "hover:text-foreground",
          )}
          aria-label={action.label}
          disabled={action.disabled}
          onClick={(e) => {
            e.stopPropagation();
            action.onSelect();
          }}
        >
          {action.icon}
        </Button>
      ))}
    </>
  );
}
