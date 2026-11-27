import { IconClock } from "@/shared/ui/icons";
import { PublicCard } from "@/shared/ui/public-page";

import { formatViewClosesAt } from "../lib/officer-view";

/** What this page is and how long it stays open (the view closes 2 hours after the scan). */
export function BinderStatusCard({ expiresAt }: { expiresAt: string }) {
  const closesAt = formatViewClosesAt(expiresAt);

  return (
    <PublicCard className="flex items-center gap-3 md:px-5">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface-card text-label-secondary">
        <IconClock className="size-5" aria-hidden="true" />
      </span>
      <div className="flex min-w-0 flex-col">
        <p className="text-sm leading-5 font-semibold text-label">Roadside documents</p>
        <p className="text-[13px] leading-4.5 font-medium text-label-tertiary">
          {closesAt
            ? `This view closes at ${closesAt}.`
            : "This view closes 2 hours after the scan."}
        </p>
      </div>
    </PublicCard>
  );
}
