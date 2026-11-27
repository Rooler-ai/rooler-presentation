import { IconCheckCircle } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";
import type { StatusBadgeConfig } from "../model/status-config";

/**
 * Outlined status pill (Figma 918:35820): bordered surface chip with colored
 * medium 12px text; terminal statuses carry a trailing check icon.
 * `lg` is the detail-header variant (Figma 918:40621).
 */
export function StatusBadge({
  config,
  size = "sm",
}: {
  config: StatusBadgeConfig;
  size?: "sm" | "lg";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-[8px] border border-line bg-surface text-xs/[18px] font-medium",
        size === "lg" ? "h-[30px] px-2" : "h-6 px-1.5",
        config.pillClassName,
      )}
    >
      {config.label}
      {config.withCheck ? <IconCheckCircle className="size-3.5 shrink-0" aria-hidden /> : null}
    </span>
  );
}
