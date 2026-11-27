import type { ReactNode } from "react";

import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { PublicCard } from "@/shared/ui/public-page";

/** A centred message card for a state the link-error copy doesn't cover (rate limiting, a locked link). */
export function PtiPublicNoticeCard({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <PublicCard className="flex flex-col items-center gap-3 px-6 py-10 text-center">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl leading-6.5 font-semibold text-label">{title}</h1>
        <p className="text-sm font-medium text-label-tertiary">{description}</p>
      </div>
      {action}
    </PublicCard>
  );
}

export function PtiPublicRetryButton({
  isPending,
  onClick,
}: {
  isPending: boolean;
  onClick: () => unknown;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      disabled={isPending}
      onClick={onClick}
      className="h-9 cursor-pointer gap-1.5 rounded-xl px-3"
    >
      {isPending ? <Spinner className="size-4" /> : null}
      Try again
    </Button>
  );
}
