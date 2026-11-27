import { cn } from "@/shared/lib/cn";

import { FEEDBACK_TYPE_CONFIG } from "../model/type-config";
import type { FeedbackType } from "../model/types";

export function FeedbackTypeBadge({ type }: { type: FeedbackType }) {
  const info = FEEDBACK_TYPE_CONFIG[type];
  const Icon = info.icon;
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center gap-1 rounded-full px-2 text-xs font-medium",
        info.bgClass,
        info.textClass,
      )}
    >
      <Icon className="h-3 w-3" aria-hidden />
      {info.label}
    </span>
  );
}
