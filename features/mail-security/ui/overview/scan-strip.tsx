import { MAIL_SECURITY_FLAGGED_LEVELS, MAIL_SECURITY_LEVEL_LABELS } from "@/entities/mail-security";
import { cn } from "@/shared/lib/cn";

import type { WeekTally } from "../../lib/week-tally";

/** The level badge's hues — the same the trend chart stacks. */
const SEGMENT_CLASS = {
  clean: "bg-line",
  caution: "bg-accent-yellow",
  suspicious: "bg-accent-orange",
  malicious: "bg-accent-red",
} as const;

/**
 * The week's mail as one strip: the clean messages a quiet run, each flagged
 * level a coloured segment in proportion. A level with anything in it is never
 * thinner than a sliver you can see — two bad messages in two thousand still
 * show. Under it, the same split in numbers.
 */
export function ScanStrip({ tally, size = "lg" }: { tally: WeekTally; size?: "md" | "lg" }) {
  const segments = [
    { key: "clean" as const, count: tally.clean },
    ...MAIL_SECURITY_FLAGGED_LEVELS.map((level) => ({ key: level, count: tally.levels[level] })),
  ];
  const drawn = segments.filter((segment) => segment.count > 0);

  return (
    <div className="flex flex-col gap-2.5">
      <div
        aria-hidden
        className={cn(
          "flex w-full gap-0.5 overflow-hidden rounded-full",
          size === "lg" ? "h-2.5" : "h-1.5",
          drawn.length === 0 && "bg-surface-tertiary",
        )}
      >
        {drawn.map((segment) => (
          <span
            key={segment.key}
            className={cn("min-w-2 rounded-full", SEGMENT_CLASS[segment.key])}
            style={{ flexGrow: segment.count, flexBasis: 0 }}
          />
        ))}
      </div>
      <dl className="flex flex-wrap gap-x-5 gap-y-1 text-sm leading-5">
        {segments.map((segment) => (
          <div key={segment.key} className="flex items-center gap-1.5">
            <span
              aria-hidden
              className={cn("size-2 shrink-0 rounded-full", SEGMENT_CLASS[segment.key])}
            />
            <dt className="text-label-secondary">{MAIL_SECURITY_LEVEL_LABELS[segment.key]}</dt>
            <dd
              className={cn(
                "font-medium tabular-nums",
                segment.count > 0 ? "text-label" : "text-label-tertiary",
              )}
            >
              {segment.count.toLocaleString()}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
