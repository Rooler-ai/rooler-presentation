import { cn } from "@/shared/lib/cn";

/**
 * "Default" pill of the company's default PTI checklist — the one a new
 * schedule gets when none is picked. Same pill as the templates grid's Status.
 */
export function PtiDefaultBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center rounded-[10px] border border-line bg-surface px-2.5 text-xs/[18px] font-medium whitespace-nowrap text-accent-blue",
        className,
      )}
    >
      Default
    </span>
  );
}
