import { cn } from "@/shared/lib/cn";
import { OutlineStatusBadge, TruncatedText } from "@/shared/ui";
import {
  HIRING_STAGE_LABEL,
  HIRING_STAGE_TEXT_CLASS,
  type HiringStage,
} from "@/entities/hr-pipeline";

/**
 * Outline stage pill (Figma 6951:86693): white, neutral border, radius 10,
 * 12px medium stage-coloured name. An archived case keeps its stage; the pill
 * then reads muted, "Screening · Archived".
 */
export function StageBadge({
  stage,
  archived = false,
  className,
}: {
  stage: HiringStage;
  archived?: boolean;
  className?: string;
}) {
  const name = archived ? `${HIRING_STAGE_LABEL[stage]} · Archived` : HIRING_STAGE_LABEL[stage];
  return (
    <OutlineStatusBadge
      label={<TruncatedText className="min-w-0">{name}</TruncatedText>}
      className={cn(
        "max-w-full rounded-[10px] px-2",
        archived ? "text-label-tertiary" : HIRING_STAGE_TEXT_CLASS[stage],
        className,
      )}
    />
  );
}
