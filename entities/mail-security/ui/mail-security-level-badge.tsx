import { cn } from "@/shared/lib/cn";

import {
  isMailSecurityLevel,
  mailSecurityLevelLabel,
  type MailSecurityLevel,
} from "../model/levels";

/**
 * Tinted pill per level, token colours only. Caution keeps a neutral label on a
 * yellow wash — yellow text on white is unreadable — and the dot carries the hue.
 */
const LEVEL_CLASS: Record<MailSecurityLevel, { pill: string; dot: string }> = {
  clean: { pill: "bg-accent-green/10 text-accent-green", dot: "bg-accent-green" },
  caution: { pill: "bg-accent-yellow/15 text-label", dot: "bg-accent-yellow" },
  suspicious: { pill: "bg-accent-orange/10 text-accent-orange", dot: "bg-accent-orange" },
  malicious: { pill: "bg-accent-red/10 text-accent-red", dot: "bg-accent-red" },
};

const UNKNOWN_CLASS = { pill: "bg-surface-secondary text-label-secondary", dot: "bg-line" };

export type MailSecurityLevelBadgeProps = {
  /** A verdict's `level` (`clean | caution | suspicious | malicious`); an unknown one reads verbatim. */
  level: string | null | undefined;
  className?: string;
};

/** A verdict level as a dot + label pill (verdict log rows, the detail sheet, the inbox banner). */
export function MailSecurityLevelBadge({ level, className }: MailSecurityLevelBadgeProps) {
  const tone = isMailSecurityLevel(level) ? LEVEL_CLASS[level] : UNKNOWN_CLASS;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs leading-5 font-medium whitespace-nowrap",
        tone.pill,
        className,
      )}
    >
      <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", tone.dot)} />
      {mailSecurityLevelLabel(level)}
    </span>
  );
}
