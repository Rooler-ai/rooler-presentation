import type { ReactNode } from "react";

import { IconClock } from "@/shared/ui/icons";
import { PublicCard } from "@/shared/ui/public-page";

/**
 * A full-page state the officer can act on — the view closed, too many scans —
 * in the same centred card as `PublicLinkError`, with the binder's own words
 * (that component always shows the backend's 410 text and a connection message
 * for anything that is not 404 / 410).
 */
export function BinderNoticeCard({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action: ReactNode;
}) {
  return (
    <PublicCard className="flex flex-col items-center gap-4 px-6 py-10 text-center">
      <span className="flex size-12 items-center justify-center rounded-full border border-line bg-surface-card text-accent-orange">
        <IconClock className="size-6" aria-hidden="true" />
      </span>
      <div className="flex flex-col gap-1">
        <h1 className="text-xl leading-6.5 font-semibold text-label">{title}</h1>
        <p className="text-sm font-medium text-label-tertiary">{description}</p>
      </div>
      {action}
    </PublicCard>
  );
}
