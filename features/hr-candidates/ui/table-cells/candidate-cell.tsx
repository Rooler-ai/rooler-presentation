import { Avatar, AvatarFallback, AvatarImage } from "@/shared/ui/components/avatar";
import { TruncatedText } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";

import type { CandidateRow } from "../../model/candidate-row";

/** "Company driver · Nashville, TN" — whichever of position and location exist. */
const subtitleOf = (row: CandidateRow): string | null =>
  [row.position, row.location].filter(Boolean).join(" · ") || null;

/**
 * Candidate column (Figma 6951:86693): 32px round initials avatar (the photo
 * when there is one), the name in 14px medium over "position · location".
 * The name opens the candidate.
 */
export function CandidateCell({
  row,
  onOpen,
}: {
  row: CandidateRow;
  onOpen: (id: string) => void;
}) {
  const subtitle = subtitleOf(row);
  return (
    <span className="flex min-w-0 items-center gap-3">
      <Avatar className="size-8 shrink-0 border border-line">
        {row.photoUrl ? <AvatarImage src={row.photoUrl} alt={row.fullName} /> : null}
        <AvatarFallback className="bg-surface-secondary text-xs font-medium text-label-secondary">
          {row.initials}
        </AvatarFallback>
      </Avatar>
      <span className="flex min-w-0 flex-col">
        <button
          type="button"
          onClick={() => onOpen(row.id)}
          className="w-fit max-w-full min-w-0 text-left text-sm/5 font-medium text-label hover:text-primary hover:underline [text-underline-position:from-font]"
        >
          <TruncatedText>{row.fullName}</TruncatedText>
        </button>
        {subtitle ? (
          <TruncatedText className="text-xs/4 text-label-secondary">{subtitle}</TruncatedText>
        ) : null}
      </span>
    </span>
  );
}

const NAME_WIDTHS = ["w-28", "w-20", "w-32", "w-24"] as const;

/** Loading shape of the Candidate cell: round avatar + two lines. */
export function CandidateCellSkeleton({ rowIndex }: { rowIndex: number }) {
  return (
    <span aria-hidden className="flex w-full min-w-0 items-center gap-3">
      <Skeleton className="size-8 shrink-0 rounded-full" />
      <span className="flex min-w-0 flex-col gap-1.5">
        <Skeleton className={`h-3.5 rounded-md ${NAME_WIDTHS[rowIndex % NAME_WIDTHS.length]}`} />
        <Skeleton className="h-3 w-36 rounded-md" />
      </span>
    </span>
  );
}
