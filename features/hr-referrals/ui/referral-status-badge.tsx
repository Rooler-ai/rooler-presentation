import { cn } from "@/shared/lib/cn";

import { ReferralRewardStatus } from "../model/types";
import type { ReferralRewardListRead } from "../model/types";

type Status = ReferralRewardListRead["status"];

const STATUS_CONFIG: Record<Status, { label: string; className: string }> = {
  [ReferralRewardStatus.pending]: {
    label: "Pending",
    className: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
  },
  [ReferralRewardStatus.eligible]: {
    label: "Eligible",
    className: "bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300",
  },
  [ReferralRewardStatus.paid]: {
    label: "Paid",
    className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
  },
  [ReferralRewardStatus.void]: {
    label: "Void",
    className: "bg-muted text-muted-foreground",
  },
};

export function ReferralStatusBadge({ status }: { status: Status }) {
  const info = STATUS_CONFIG[status] ?? STATUS_CONFIG[ReferralRewardStatus.pending];
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center rounded-full px-2 text-xs font-medium",
        info.className,
      )}
    >
      {info.label}
    </span>
  );
}
