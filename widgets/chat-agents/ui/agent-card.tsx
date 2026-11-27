import { ScopedLink } from "@/shared/ui";
import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

/** One card of the agents gallery: an icon tile (and extras at the top right), a title, two lines. */
export function AgentCard({
  href,
  tile,
  trailing,
  title,
  text,
  dashed = false,
}: {
  href?: string;
  tile: ReactNode;
  trailing?: ReactNode;
  title: string;
  text?: string | null;
  /** Create / template cards; a saved agent is solid. */
  dashed?: boolean;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        {tile}
        {trailing}
      </div>
      <div className="mt-auto pt-4">
        <p className="truncate text-sm font-medium text-label">{title}</p>
        {text && <p className="mt-0.5 line-clamp-2 text-xs/4 text-label-secondary">{text}</p>}
      </div>
    </>
  );
  const className = cn(
    "flex h-[124px] flex-col rounded-xl border p-3.5 transition-colors",
    dashed
      ? "border-dashed border-line bg-surface hover:bg-surface-secondary"
      : "border-line bg-surface-secondary hover:bg-surface-tertiary",
  );
  return href ? (
    <ScopedLink href={href} className={className}>
      {body}
    </ScopedLink>
  ) : (
    <div className={className}>{body}</div>
  );
}

export const CARD_GRID = "grid grid-cols-[repeat(auto-fill,minmax(232px,1fr))] gap-3";
