import { cn } from "@/shared/lib/cn";

import { statusLabel } from "../model/labels";

const STATUS_CLASS: Record<string, string> = {
  draft: "bg-surface-secondary text-label-secondary",
  published: "bg-accent-green/10 text-accent-green",
  withdrawn: "bg-accent-red/10 text-accent-red",
};

/** Draft / Published / Withdrawn — the settings pages' status pill (as the advisories'). */
export function AnnouncementStatusChip({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-full px-2 text-xs leading-5 font-medium whitespace-nowrap",
        STATUS_CLASS[status] ?? STATUS_CLASS.draft,
      )}
    >
      {statusLabel(status)}
    </span>
  );
}
