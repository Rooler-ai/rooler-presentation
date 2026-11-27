import { cn } from "@/shared/lib/cn";

import { OFFBOARDING_STATUS_INFO } from "../model/status-config";
import type { OffboardingStatus } from "../model/types";

export function ProcessStatusBadge({ status }: { status: OffboardingStatus }) {
  const info = OFFBOARDING_STATUS_INFO[status];
  const Icon = info.icon;
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center gap-1 rounded-full px-2 text-xs font-medium",
        info.badge,
      )}
    >
      <Icon className="h-3 w-3" />
      {info.label}
    </span>
  );
}
