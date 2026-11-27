import type { MailSecurityStatsCounts } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";

import { weekHeadline, weekLevelsLine, weekTally } from "../../lib/week-tally";
import { ScanStrip } from "./scan-strip";

/**
 * A week of scanned mail, the way this week and the digest both tell it: the
 * answer in one line, what the flagged ones were and what people did about
 * them, then the strip. `lg` is the page's opening; `md` sits inside a card.
 */
export function WeekSummary({
  counts,
  released,
  reported,
  size = "lg",
}: {
  counts: MailSecurityStatsCounts | null | undefined;
  /** Marked safe by a person. */
  released: number | undefined;
  /** Reported as phishing by a person. */
  reported: number | undefined;
  size?: "md" | "lg";
}) {
  const tally = weekTally(counts);
  const levels = weekLevelsLine(tally);
  const acted = [
    `${(released ?? 0).toLocaleString()} marked safe`,
    `${(reported ?? 0).toLocaleString()} reported`,
  ];

  return (
    <div className={cn("flex flex-col", size === "lg" ? "gap-4" : "gap-3")}>
      <div className="flex flex-col gap-1">
        <p
          className={cn(
            "font-medium text-label",
            size === "lg" ? "text-2xl/8 sm:text-[28px]/9" : "text-lg/7",
          )}
        >
          {weekHeadline(tally)}
        </p>
        <p className="text-sm leading-5 text-label-secondary">
          {levels ? <span className="text-label">{levels}</span> : null}
          {levels ? " · " : null}
          {acted.join(" · ")}
        </p>
      </div>
      <ScanStrip tally={tally} size={size} />
    </div>
  );
}
