"use client";

import { cn } from "@/shared/lib/cn";
import { Label } from "@/shared/ui/components/label";
import { Switch } from "@/shared/ui/components/switch";

export type SwitchListItem = {
  key: string;
  label: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  onCheckedChange: (checked: boolean) => void;
  onHover?: (hovered: boolean) => void;
};

export type SwitchListProps = {
  items: SwitchListItem[];
  className?: string;
  itemClassName?: string;
};

export const SwitchList = ({ items, className, itemClassName }: SwitchListProps) => {
  return (
    <div className={cn("space-y-0", className)}>
      {items.map((item) => {
        const id = `switch-list-${item.key}`;
        return (
          <div
            key={item.key}
            className={cn(
              "flex items-start justify-between gap-4 border-b border-border/60 py-3 last:border-b-0",
              itemClassName,
            )}
            onMouseEnter={() => item.onHover?.(true)}
            onMouseLeave={() => item.onHover?.(false)}
          >
            <div className="min-w-0 space-y-0.5">
              <Label htmlFor={id} className="text-sm leading-snug">
                {item.label}
              </Label>
              {item.description ? (
                <p className="text-muted-foreground text-xs">{item.description}</p>
              ) : null}
            </div>
            <Switch
              id={id}
              size="sm"
              checked={item.checked}
              disabled={item.disabled}
              aria-label={item.label}
              onCheckedChange={(checked) => item.onCheckedChange(Boolean(checked))}
            />
          </div>
        );
      })}
    </div>
  );
};

