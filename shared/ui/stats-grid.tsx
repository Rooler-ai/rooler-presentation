import { cn } from "@/shared/lib/cn";

import { Tooltip, TooltipContent, TooltipTrigger } from "./components/tooltip";
import { IconInfoCircle } from "./icons";

export interface StatsCardChange {
  /** "12.4%" / "0.8 pt" — the magnitude; `trend` carries the direction. */
  value: string;
  /** `flat` — the two periods read as the same: no arrow, no colour. */
  trend: "up" | "down" | "flat";
}

interface StatsCardProps {
  title: string;
  value: string;
  /** `null` — nothing to compare against; the card says so instead of a green dash. */
  change: StatsCardChange | null;
  /** Caption after the trend value; defaults to "vs last week". */
  changeCaption?: string;
  /** What stands in for the trend line while `change` is `null`. */
  noChangeCaption?: string;
  /** One sentence on where the figure comes from — an info icon by the title. */
  hint?: string;
  icon: React.ReactNode;
}

const TREND_GLYPH = { up: "↗", down: "↘", flat: "→" } as const;
const TREND_COLOR = {
  up: "text-accent-green",
  down: "text-accent-red",
  flat: "text-label-secondary",
} as const;

export function StatsCard({
  title,
  value,
  change,
  changeCaption = "vs last week",
  noChangeCaption = "No previous period to compare",
  hint,
  icon,
}: StatsCardProps) {
  return (
    <div className="relative p-4 lg:p-5 before:absolute before:inset-y-8 before:right-0 before:w-px before:bg-gradient-to-b before:from-line/30 before:via-line before:to-line/30 last:before:hidden">
      <div className="flex items-center gap-4">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-full border border-primary/20 bg-primary/10 text-primary max-[480px]:hidden">
          {icon}
        </div>
        <div className="min-w-0">
          <h3 className="flex items-center gap-1 text-xs font-medium tracking-widest text-label-secondary uppercase">
            {title}
            {hint ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    tabIndex={0}
                    aria-label={`About ${title}`}
                    className="inline-flex cursor-default rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    <IconInfoCircle className="size-3.5 text-label-tertiary" aria-hidden="true" />
                  </span>
                </TooltipTrigger>
                <TooltipContent className="max-w-xs text-xs normal-case tracking-normal">
                  {hint}
                </TooltipContent>
              </Tooltip>
            ) : null}
          </h3>
          <div className="mb-2 text-2xl font-semibold text-label">{value}</div>
          {change ? (
            <div className="text-xs text-label-secondary">
              <span className={cn("font-medium", TREND_COLOR[change.trend])}>
                {TREND_GLYPH[change.trend]} {change.value}
              </span>{" "}
              {changeCaption}
            </div>
          ) : (
            <div className="text-xs text-label-tertiary">{noChangeCaption}</div>
          )}
        </div>
      </div>
    </div>
  );
}

interface StatsGridProps {
  stats: StatsCardProps[];
}

export function StatsGrid({ stats }: StatsGridProps) {
  return (
    <div className="grid grid-cols-2 rounded-xl border border-line bg-surface min-[1200px]:grid-cols-4">
      {stats.map((stat) => (
        <StatsCard key={stat.title} {...stat} />
      ))}
    </div>
  );
}
