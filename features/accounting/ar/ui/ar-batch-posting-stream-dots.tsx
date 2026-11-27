import { cn } from "@shared/lib";
import { formatArBatchStatus } from "../lib/formatters";
import type { ArBatchStatus } from "@/shared/api/generated/models";

type ArBatchPostingStreamDotsProps = {
  className?: string;
};

/** Three minimal dots; opacity cycles in sequence via `animate-ar-posting-dot`. */
export function ArBatchPostingStreamDots({ className }: ArBatchPostingStreamDotsProps) {
  return (
    <span
      className={cn("inline-flex min-w-[0.625rem] items-baseline gap-px leading-none", className)}
      aria-hidden
    >
      <span className="animate-ar-posting-dot">.</span>
      <span className="animate-ar-posting-dot [animation-delay:150ms]">.</span>
      <span className="animate-ar-posting-dot [animation-delay:300ms]">.</span>
    </span>
  );
}

type ArBatchStatusLabelProps = {
  status: ArBatchStatus;
  showPostingDots?: boolean;
  className?: string;
};

export function ArBatchStatusLabel({
  status,
  showPostingDots = false,
  className,
}: ArBatchStatusLabelProps) {
  return (
    <span className={cn("inline-flex items-baseline gap-px", className)}>
      {formatArBatchStatus(status)}
      {showPostingDots ? <ArBatchPostingStreamDots className="text-[1em] opacity-80" /> : null}
    </span>
  );
}
