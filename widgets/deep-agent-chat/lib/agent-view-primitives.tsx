/**
 * Components the agent's `render_ui` vocabulary names but no library ships under these
 * names and props — adapters over the app's own pieces, so agent-drawn views look like
 * the rest of Rooler. The props are exactly what the agent writes (seen in dev
 * conversations, 2026-09-29); anything else it passes is ignored.
 */
import { StatTrendCard } from "@/shared/ui/stat-trend-card";

interface StatProps {
  label: string;
  value: string | number;
  /** `"up"` / `"down"` — the arrow and colour of the caption. */
  trend?: string;
  /** Caption under the figure ("+12% vs last month"). */
  hint?: string;
}

/**
 * One KPI: `<Stat label="Revenue" value="$184,500" trend="up" hint="+12% vs last month" />`.
 * The summary-strip stat card, a size down — the agent lays them 2–4 to a row.
 */
export function Stat({ label, value, trend, hint }: StatProps) {
  const direction = trend === "up" || trend === "down" ? trend : undefined;
  const caption = hint ?? (direction === "up" ? "Up" : direction === "down" ? "Down" : undefined);
  return (
    <StatTrendCard
      label={String(label)}
      value={String(value)}
      valueClassName="text-2xl/8"
      trend={
        caption
          ? {
              label: caption,
              direction: direction ?? "none",
              tone: direction === "up" ? "positive" : direction === "down" ? "negative" : "muted",
            }
          : undefined
      }
    />
  );
}

interface ProgressProps {
  /** Percent, 0–100 (clamped; a non-number reads as 0). */
  value?: number | string;
  /** Shown over the bar with the percent at its end. */
  label?: string;
}

/** `<Progress value={75} label="7 of 10 checks passed" />` — a labelled bar. */
export function Progress({ value, label }: ProgressProps) {
  const percent = Math.min(100, Math.max(0, Number(value) || 0));
  return (
    <div className="flex flex-col gap-1.5">
      {label ? (
        <div className="flex items-center justify-between gap-3 text-sm/5 font-medium">
          <span className="min-w-0 text-label">{label}</span>
          <span className="shrink-0 tabular-nums text-label-secondary">{Math.round(percent)}%</span>
        </div>
      ) : null}
      <div
        role="progressbar"
        aria-valuenow={Math.round(percent)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
        className="h-2 overflow-hidden rounded-full bg-surface-tertiary"
      >
        <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
