import type { ComponentProps } from "react";

import { cn } from "@/shared/lib/cn";
import { IconMarkerPin01, IconPlus } from "@/shared/ui/icons";

/**
 * The stop or trip a task hangs off (Figma 4919:70477), and the scope
 * picker's trigger. With no scope, a card shows a faint "+ Stop" only while
 * hovered (there is no design for it — the chip's own look, dashed), and the
 * create form (`md`) a pin like its other icon buttons.
 */
export function ScopeChip({
  scope,
  size = "sm",
  className,
  ...props
}: {
  scope: { label: string; title: string } | null;
  size?: "sm" | "md";
} & ComponentProps<"button">) {
  return (
    <button
      type="button"
      title={scope?.title ?? "Pin to a stop or trip"}
      aria-label={scope ? `For: ${scope.title}` : "Pin to a stop or trip"}
      className={cn(
        "flex shrink-0 cursor-pointer items-center justify-center gap-1 border border-line bg-surface-card text-sm font-medium whitespace-nowrap text-primary hover:bg-surface-tertiary disabled:cursor-default disabled:hover:bg-surface-card",
        size === "sm" ? "h-6 rounded-lg px-1.5" : "h-8 rounded-[10px]",
        size === "md" && (scope ? "px-2" : "w-8"),
        size === "sm" &&
          !scope &&
          "border-dashed text-label-secondary opacity-0 transition-opacity group-hover/kanban-card:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100",
        className,
      )}
      {...props}
    >
      {scope ? (
        scope.label
      ) : size === "sm" ? (
        <>
          <IconPlus className="size-3.5" aria-hidden />
          Stop
        </>
      ) : (
        <IconMarkerPin01 className="size-4" aria-hidden />
      )}
    </button>
  );
}
